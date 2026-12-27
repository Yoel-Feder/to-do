import Database from "better-sqlite3";
import { getMigrations } from "better-auth/db/migration";
import { beforeAll, beforeEach, expect, test } from "vitest";
import { setAssigned } from "./assignees";
import { createBoard, getBoard } from "./boards";
import { addCard, deleteCard } from "./cards";
import { addComment, deleteComment } from "./comments";
import { createAuth } from "./create-auth";
import {
  answerInvitation,
  cancelInvitation,
  invite,
  leaveBoard,
  removeMember,
  setMemberRole,
} from "./members";
import { bellVersion, getBell, markRead } from "./notifications";
import { applySchema } from "./schema";

let db: Database.Database;
let accounts: Buffer;
let owner: string;
let member: string;
let board: string;
let card: string;

beforeAll(async () => {
  db = new Database(":memory:");
  const auth = createAuth(db);
  await (await getMigrations(auth.options)).runMigrations();
  const signUp = async (name: string) => {
    const body = { name, email: `${name}@example.com`, password: "correct-horse" };
    return (await auth.api.signUpEmail({ body })).user.id;
  };
  owner = await signUp("Olive");
  member = await signUp("Mia");
  accounts = db.serialize();
});

/** Mia is an editor, and nobody has any notifications yet. */
beforeEach(() => {
  db = new Database(accounts);
  applySchema(db);
  board = createBoard(db, owner, "Trip", ["To do"]);
  join();
  addCard(db, owner, getBoard(db, owner, board)!.lists[0].id, "Tent");
  card = getBoard(db, owner, board)!.lists[0].cards[0].id;
  db.exec("delete from notification");
});

function join() {
  invite(db, owner, board, "mia@example.com", "editor");
  answerInvitation(db, member, board, true);
}

/** The kinds of the user's notifications, newest first. */
const kinds = (userId: string) =>
  getBell(db, userId).notifications.map(({ kind }) => kind);

test("an invitation tells the invited, and its answer the owner", () => {
  leaveBoard(db, member, board);
  for (const [accept, answer] of [[false, "declined"], [true, "accepted"]] as const) {
    invite(db, owner, board, "mia@example.com", "viewer");
    expect(getBell(db, member)).toMatchObject({
      unread: 1,
      notifications: [
        { kind: "invited", actorName: "Olive", boardName: "Trip", read: false },
      ],
    });
    answerInvitation(db, member, board, accept);
    // It has been dealt with.
    expect(kinds(member)).toEqual([]);
    expect(getBell(db, owner).notifications[0]).toMatchObject({
      kind: answer,
      actorName: "Mia",
    });
  }
});

test("a cancelled invitation takes its notification back", () => {
  leaveBoard(db, member, board);
  invite(db, owner, board, "mia@example.com", "viewer");
  cancelInvitation(db, owner, board, member);
  expect(kinds(member)).toEqual([]);
});

test("being assigned is told once, and taken back", () => {
  setAssigned(db, owner, card, member, true);
  setAssigned(db, owner, card, member, true);
  expect(getBell(db, member).notifications).toMatchObject([
    { kind: "assigned", cardId: card, cardTitle: "Tent" },
  ]);
  setAssigned(db, owner, card, member, false);
  expect(kinds(member)).toEqual([]);
});

test("comments are told to who is assigned, but never to their author", () => {
  addComment(db, owner, card, "Nobody is assigned");
  expect(kinds(member)).toEqual([]);
  setAssigned(db, member, card, member, true);
  setAssigned(db, member, card, owner, true);
  addComment(db, member, card, "Which one?");
  expect(kinds(member)).toEqual([]);
  expect(kinds(owner)).toEqual(["commented", "assigned"]);
  const [comment] = getBoard(db, owner, board)!.lists[0].cards[0].comments.slice(-1);
  deleteComment(db, member, comment.id);
  expect(kinds(owner)).toEqual(["assigned"]);
  deleteCard(db, owner, card);
  expect(kinds(owner)).toEqual([]);
});

test("a new role is told, but not the same one again", () => {
  setMemberRole(db, owner, board, member, "viewer");
  expect(setMemberRole(db, owner, board, member, "viewer")).toBe(board);
  expect(getBell(db, member).notifications).toMatchObject([
    { kind: "role", role: "viewer" },
  ]);
});

test("someone removed is told only that", () => {
  setAssigned(db, owner, card, member, true);
  removeMember(db, owner, board, member);
  expect(kinds(member)).toEqual(["removed"]);
});

test("people can only read their own", () => {
  setAssigned(db, owner, card, member, true);
  addComment(db, owner, card, "Hi");
  const [{ id }] = getBell(db, member).notifications;
  const before = bellVersion(db, member);
  markRead(db, owner, id);
  markRead(db, owner, null);
  expect(getBell(db, member).unread).toBe(2);
  expect(bellVersion(db, member)).toBe(before);
  markRead(db, member, id);
  expect(getBell(db, member).unread).toBe(1);
  expect(bellVersion(db, member)).not.toBe(before);
  markRead(db, member, null);
  expect(getBell(db, member).unread).toBe(0);
});

test("only the newest are kept", () => {
  setAssigned(db, owner, card, member, true);
  for (let i = 0; i < 60; i++) addComment(db, owner, card, `${i}`);
  expect(getBell(db, member).unread).toBe(50);
  expect(kinds(member)).not.toContain("assigned");
});
