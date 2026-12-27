import Database from "better-sqlite3";
import { getMigrations } from "better-auth/db/migration";
import { beforeAll, beforeEach, expect, test } from "vitest";
import { Refused } from "./access";
import {
  createBoard,
  deleteBoard,
  getBoard,
  listBoards,
  renameBoard,
} from "./boards";
import { addCard, deleteCard, moveCard, updateCard } from "./cards";
import { addItem, deleteItem, editItem, setItemDone } from "./checklist";
import { setAssigned } from "./assignees";
import {
  addComment,
  deleteComment,
  editComment,
  parseComment,
} from "./comments";
import { createAuth } from "./create-auth";
import { createLabel, deleteLabel, setCardLabel, updateLabel } from "./labels";
import { addList, deleteList, renameList } from "./lists";
import {
  answerInvitation,
  cancelInvitation,
  invite,
  leaveBoard,
  listInvitations,
  listPeople,
  parseEmail,
  removeMember,
  setMemberRole,
} from "./members";
import { parseMemberRole, type MemberRole } from "./roles";
import { applySchema } from "./schema";

let db: Database.Database;
/** A database with only the accounts. Making those is slow, so it's done once. */
let accounts: Buffer;
let owner: string;
let editor: string;
let viewer: string;
let invited: string;
let stranger: string;
/** Has an editor, a viewer and someone who hasn't answered yet. */
let board: string;

const emailOf = (name: string) => `${name}@example.com`;

beforeAll(async () => {
  db = new Database(":memory:");
  const auth = createAuth(db);
  await (await getMigrations(auth.options)).runMigrations();
  const signUp = async (name: string) => {
    const body = { name, email: emailOf(name), password: "correct-horse" };
    return (await auth.api.signUpEmail({ body })).user.id;
  };
  owner = await signUp("Olive");
  editor = await signUp("Eddie");
  viewer = await signUp("Vera");
  invited = await signUp("Ivan");
  stranger = await signUp("Sam");
  accounts = db.serialize();
});

beforeEach(() => {
  db = new Database(accounts);
  applySchema(db);

  board = createBoard(db, owner, "Website", ["To do", "Done"]);
  join("eddie", editor, "editor");
  join("vera", viewer, "viewer");
  invite(db, owner, board, emailOf("ivan"), "editor");
});

function join(name: string, userId: string, role: MemberRole) {
  invite(db, owner, board, emailOf(name), role);
  answerInvitation(db, userId, board, true);
}

/** Adds a card to the board's first list, and returns its id. */
function newCard() {
  const [list] = getBoard(db, owner, board)!.lists;
  addCard(db, owner, list.id, "Card");
  return getBoard(db, owner, board)!.lists[0].cards.at(-1)!.id;
}

/** The names of who is assigned to the card, as the owner sees them. */
const assignedTo = (cardId: string) =>
  getBoard(db, owner, board)!
    .lists.flatMap((list) => list.cards)
    .find((card) => card.id === cardId)!
    .assignees.map(({ name }) => name);

const roleOf = (userId: string) => getBoard(db, userId, board)?.role;

/** Everything on the board and everyone in it, to see that nothing changed. */
const everything = () => ({
  board: getBoard(db, owner, board),
  people: listPeople(db, owner, board),
});

test("only an answered invitation lets someone in, with the role it was for", () => {
  expect(roleOf(owner)).toBe("owner");
  expect(roleOf(editor)).toBe("editor");
  expect(roleOf(viewer)).toBe("viewer");
  expect(roleOf(invited)).toBeUndefined();
  expect(roleOf(stranger)).toBeUndefined();
  expect(listBoards(db, editor)).toMatchObject([
    { id: board, role: "editor", ownerName: "Olive", lists: 2 },
  ]);
  expect(listBoards(db, owner)).toMatchObject([{ id: board, role: "owner" }]);
  expect(listBoards(db, invited)).toEqual([]);
});

test("an invitation is shown until it is answered", () => {
  expect(listInvitations(db, invited)).toEqual([
    {
      boardId: board,
      boardName: "Website",
      ownerName: "Olive",
      role: "editor",
    },
  ]);
  expect(listInvitations(db, stranger)).toEqual([]);
  expect(answerInvitation(db, invited, board, true)).toBe(board);
  expect(listInvitations(db, invited)).toEqual([]);
  expect(answerInvitation(db, invited, board, true)).toBeNull();
});

test("declining keeps someone out, and they can be invited again", () => {
  expect(answerInvitation(db, invited, board, false)).toBe(board);
  expect(roleOf(invited)).toBeUndefined();
  expect(answerInvitation(db, invited, board, true)).toBeNull();
  expect(invite(db, owner, board, emailOf("ivan"), "viewer")).toBe(board);
  answerInvitation(db, invited, board, true);
  expect(roleOf(invited)).toBe("viewer");
});

test("nobody can answer an invitation that isn't theirs, or was cancelled", () => {
  expect(answerInvitation(db, stranger, board, true)).toBeNull();
  expect(cancelInvitation(db, owner, board, invited)).toBe(board);
  expect(cancelInvitation(db, owner, board, invited)).toBeNull();
  expect(answerInvitation(db, invited, board, true)).toBeNull();
  expect(roleOf(invited)).toBeUndefined();
});

test("an invitation that makes no sense is refused, and says why", () => {
  const before = everything();
  const inviting = (email: string) => () =>
    invite(db, owner, board, email, "viewer");
  expect(inviting("nobody@example.com")).toThrow("Nobody has signed up");
  expect(inviting(emailOf("olive"))).toThrow("your own email");
  expect(inviting(emailOf("eddie"))).toThrow("Eddie is already on this board");
  expect(inviting(emailOf("ivan"))).toThrow("Ivan is already invited");
  expect(everything()).toEqual(before);
});

test("emails and roles are checked, and capitals don't matter", () => {
  expect(parseEmail("  Olive@Example.com ")).toBe("olive@example.com");
  for (const bad of ["", "  ", "x".repeat(321), null, 5]) {
    expect(parseEmail(bad)).toBeNull();
  }
  expect(parseMemberRole("viewer")).toBe("viewer");
  for (const bad of ["owner", "", null, 5]) {
    expect(parseMemberRole(bad)).toBeNull();
  }
});

test("everyone on the board sees its members, but only the owner sees more", () => {
  expect(listPeople(db, owner, board)).toEqual({
    members: [
      { id: owner, name: "Olive", email: "olive@example.com", role: "owner" },
      { id: editor, name: "Eddie", email: "eddie@example.com", role: "editor" },
      { id: viewer, name: "Vera", email: "vera@example.com", role: "viewer" },
    ],
    invited: [
      { id: invited, name: "Ivan", email: "ivan@example.com", role: "editor" },
    ],
  });
  for (const user of [editor, viewer]) {
    expect(listPeople(db, user, board)).toEqual({
      members: [
        { id: owner, name: "Olive", role: "owner" },
        { id: editor, name: "Eddie", role: "editor" },
        { id: viewer, name: "Vera", role: "viewer" },
      ],
      invited: [],
    });
  }
  for (const user of [invited, stranger]) {
    expect(listPeople(db, user, board)).toBeNull();
  }
});

/** Every way to change what is on a board. */
function contentChanges() {
  const [toDo, done] = getBoard(db, owner, board)!.lists;
  for (const title of ["A", "B"]) addCard(db, owner, toDo.id, title);
  const [a, b] = getBoard(db, owner, board)!.lists[0].cards;
  createLabel(db, owner, a.id, "Urgent", "red");
  addItem(db, owner, a.id, "Item");
  const full = getBoard(db, owner, board)!;
  const [label] = full.labels;
  const [item] = full.lists[0].cards[0].checklist;
  const details = { title: "X", description: "X", dueDate: "2027-01-01" };

  // Deleting comes last, so that everything is there for the others.
  return {
    addList: (user: string) => addList(db, user, board, "X"),
    renameList: (user: string) => renameList(db, user, toDo.id, "X"),
    addCard: (user: string) => addCard(db, user, toDo.id, "X"),
    updateCard: (user: string) => updateCard(db, user, a.id, details),
    moveCard: (user: string) => moveCard(db, user, b.id, done.id, null),
    createLabel: (user: string) => createLabel(db, user, a.id, "X", "blue"),
    updateLabel: (user: string) => updateLabel(db, user, label.id, "X", "blue"),
    setCardLabel: (user: string) =>
      setCardLabel(db, user, a.id, label.id, false),
    addItem: (user: string) => addItem(db, user, a.id, "X"),
    editItem: (user: string) => editItem(db, user, item.id, "X"),
    setItemDone: (user: string) => setItemDone(db, user, item.id, true),
    deleteItem: (user: string) => deleteItem(db, user, item.id),
    addComment: (user: string) => addComment(db, user, a.id, "X"),
    deleteLabel: (user: string) => deleteLabel(db, user, label.id),
    deleteCard: (user: string) => deleteCard(db, user, a.id),
    deleteList: (user: string) => deleteList(db, user, toDo.id),
  };
}

test.each(["owner", "editor"])("an %s can change everything on the board", (role) => {
  const user = role === "owner" ? owner : editor;
  for (const [name, change] of Object.entries(contentChanges())) {
    const before = getBoard(db, owner, board);
    expect(change(user), name).toBe(board);
    expect(getBoard(db, owner, board), name).not.toEqual(before);
  }
});

test("viewers can change nothing, and to outsiders the board isn't there", () => {
  const all = Object.entries(contentChanges());
  const before = everything();
  for (const [name, change] of all) {
    expect(() => change(viewer), name).toThrow("You can only view this board.");
    expect(change(invited), name).toBeNull();
    expect(change(stranger), name).toBeNull();
  }
  expect(everything()).toEqual(before);
});

test("only the owner can manage the board and its people", () => {
  const manage = {
    rename: (user: string) => renameBoard(db, user, board, "X") || null,
    invite: (user: string) =>
      invite(db, user, board, emailOf("sam"), "editor"),
    cancel: (user: string) => cancelInvitation(db, user, board, invited),
    setRole: (user: string) => setMemberRole(db, user, board, viewer, "editor"),
    remove: (user: string) => removeMember(db, user, board, viewer),
    delete: (user: string) => deleteBoard(db, user, board) || null,
  };
  const before = everything();
  for (const [name, change] of Object.entries(manage)) {
    for (const user of [editor, viewer]) {
      expect(() => change(user), name).toThrow(Refused);
    }
    expect(change(invited), name).toBeNull();
    expect(change(stranger), name).toBeNull();
  }
  expect(everything()).toEqual(before);
  for (const [name, change] of Object.entries(manage)) {
    expect(change(owner), name).toBeTruthy();
  }
  expect(everything()).toEqual({ board: null, people: null });
});

test("a new role counts at once", () => {
  const [list] = getBoard(db, owner, board)!.lists;
  expect(setMemberRole(db, owner, board, viewer, "editor")).toBe(board);
  expect(addCard(db, viewer, list.id, "Mine")).toBe(board);
  setMemberRole(db, owner, board, viewer, "viewer");
  expect(() => addCard(db, viewer, list.id, "More")).toThrow(Refused);
});

test("people who leave or are removed lose the board, but can come back", () => {
  expect(leaveBoard(db, viewer, board)).toBe(board);
  expect(removeMember(db, owner, board, editor)).toBe(board);
  for (const user of [viewer, editor]) {
    expect(getBoard(db, user, board)).toBeNull();
    expect(listBoards(db, user)).toEqual([]);
    expect(leaveBoard(db, user, board)).toBeNull();
    expect(removeMember(db, owner, board, user)).toBeNull();
    expect(setMemberRole(db, owner, board, user, "editor")).toBeNull();
  }
  join("vera", viewer, "editor");
  expect(roleOf(viewer)).toBe("editor");
});

test("the owner can't leave, be removed or get another role", () => {
  expect(leaveBoard(db, owner, board)).toBeNull();
  expect(removeMember(db, owner, board, owner)).toBeNull();
  expect(setMemberRole(db, owner, board, owner, "viewer")).toBeNull();
  expect(roleOf(owner)).toBe("owner");
});

test("a role is only for its own board", () => {
  const other = createBoard(db, owner, "Private", ["To do"]);
  const mine = createBoard(db, editor, "Eddie's", ["To do"]);
  expect(getBoard(db, editor, other)).toBeNull();
  const [toDo] = getBoard(db, owner, board)!.lists;
  addCard(db, owner, toDo.id, "A");
  const [card] = getBoard(db, owner, board)!.lists[0].cards;
  const [target] = getBoard(db, editor, mine)!.lists;
  // Eddie can change both boards, but cards stay on theirs.
  expect(moveCard(db, editor, card.id, target.id, null)).toBeNull();
  expect(listBoards(db, editor).map(({ role }) => role)).toEqual([
    "editor",
    "owner",
  ]);
});

test("deleting a board removes everything about its people", () => {
  const card = newCard();
  setAssigned(db, owner, card, editor, true);
  addComment(db, editor, card, "Hi");
  deleteBoard(db, owner, board);
  for (const table of ["boardMember", "invitation", "cardMember", "comment"]) {
    expect(db.prepare(`select * from ${table}`).all()).toEqual([]);
  }
  expect(listInvitations(db, invited)).toEqual([]);
});

test("boards from before there were members keep working, and can be shared", () => {
  db.exec(
    "drop table notification; drop table comment; drop table cardMember; drop table invitation; drop table boardMember;",
  );
  db.pragma("user_version = 5");
  applySchema(db);
  expect(roleOf(owner)).toBe("owner");
  expect(roleOf(editor)).toBeUndefined();
  join("eddie", editor, "editor");
  expect(roleOf(editor)).toBe("editor");
});

test("anyone on the board can be assigned, and shows in the members' order", () => {
  const card = newCard();
  for (const person of [viewer, editor, owner]) {
    expect(setAssigned(db, editor, card, person, true)).toBe(board);
  }
  expect(assignedTo(card)).toEqual(["Olive", "Eddie", "Vera"]);
  // Doing it again changes nothing.
  expect(setAssigned(db, owner, card, viewer, true)).toBe(board);
  expect(assignedTo(card)).toEqual(["Olive", "Eddie", "Vera"]);
  expect(setAssigned(db, owner, card, editor, false)).toBe(board);
  expect(setAssigned(db, owner, card, editor, false)).toBe(board);
  expect(assignedTo(card)).toEqual(["Olive", "Vera"]);
  // Everyone sees who it is, but no emails.
  expect(getBoard(db, viewer, board)!.lists[0].cards[0].assignees).toEqual([
    { id: owner, name: "Olive" },
    { id: viewer, name: "Vera" },
  ]);
});

test("only the owner and editors can assign", () => {
  const card = newCard();
  setAssigned(db, owner, card, editor, true);
  for (const on of [true, false]) {
    expect(() => setAssigned(db, viewer, card, viewer, on)).toThrow(Refused);
    expect(() => setAssigned(db, viewer, card, editor, on)).toThrow(Refused);
    expect(setAssigned(db, invited, card, editor, on)).toBeNull();
    expect(setAssigned(db, stranger, card, editor, on)).toBeNull();
    expect(setAssigned(db, owner, "nope", editor, on)).toBeNull();
  }
  expect(assignedTo(card)).toEqual(["Eddie"]);
});

test("nobody who isn't on the board can be assigned", () => {
  const card = newCard();
  for (const person of [invited, stranger, "nope"]) {
    expect(() => setAssigned(db, owner, card, person, true)).toThrow(
      "This person is no longer on the board.",
    );
  }
  expect(assignedTo(card)).toEqual([]);
});

test("leaving or being removed unassigns someone, on that board only", () => {
  const cards = [newCard(), newCard()];
  for (const card of cards) {
    for (const person of [owner, editor, viewer]) {
      setAssigned(db, owner, card, person, true);
    }
  }
  const mine = createBoard(db, editor, "Eddie's", ["To do"]);
  addCard(db, editor, getBoard(db, editor, mine)!.lists[0].id, "Mine");
  const [own] = getBoard(db, editor, mine)!.lists[0].cards;
  setAssigned(db, editor, own.id, editor, true);

  // The owner can't go, so they stay assigned.
  removeMember(db, owner, board, owner);
  leaveBoard(db, owner, board);
  removeMember(db, owner, board, editor);
  leaveBoard(db, viewer, board);
  for (const card of cards) expect(assignedTo(card)).toEqual(["Olive"]);
  expect(getBoard(db, editor, mine)!.lists[0].cards[0].assignees).toEqual([
    { id: editor, name: "Eddie" },
  ]);

  join("eddie", editor, "editor");
  for (const card of cards) expect(assignedTo(card)).toEqual(["Olive"]);
});

test("people stay assigned when their role changes or the card moves", () => {
  const card = newCard();
  setAssigned(db, owner, card, editor, true);
  setMemberRole(db, owner, board, editor, "viewer");
  moveCard(db, owner, card, getBoard(db, owner, board)!.lists[1].id, null);
  expect(assignedTo(card)).toEqual(["Eddie"]);
});

test("deleting a card removes its assignments and comments", () => {
  const card = newCard();
  setAssigned(db, owner, card, editor, true);
  addComment(db, editor, card, "Hi");
  deleteCard(db, owner, card);
  for (const table of ["cardMember", "comment"]) {
    expect(db.prepare(`select * from ${table}`).all()).toEqual([]);
  }
});

/** The card's comments, as someone on the board sees them. */
const commentsOn = (cardId: string, userId = owner) =>
  getBoard(db, userId, board)!
    .lists.flatMap((list) => list.cards)
    .find((card) => card.id === cardId)!.comments;

/** Adds a comment, and returns its id. */
function newComment(cardId: string, userId: string, text = "Hi") {
  expect(addComment(db, userId, cardId, text)).toBe(board);
  return commentsOn(cardId).at(-1)!.id;
}

test("comments are tidied, and empty or long ones refused", () => {
  expect(parseComment("  One\r\ntwo \n")).toBe("One\ntwo");
  expect(parseComment("x".repeat(2000))).toHaveLength(2000);
  for (const bad of ["", " \n ", "x".repeat(2001), null, undefined, 5]) {
    expect(parseComment(bad)).toBeNull();
  }
});

test("everyone sees the comments, oldest first, without emails", () => {
  const card = newCard();
  const before = Date.now();
  newComment(card, owner, "First");
  newComment(card, editor, "Second");
  newComment(newCard(), owner, "Elsewhere");
  for (const user of [owner, editor, viewer]) {
    expect(commentsOn(card, user)).toEqual([
      {
        id: expect.any(String),
        authorId: owner,
        authorName: "Olive",
        text: "First",
        createdAt: expect.any(Number),
        edited: false,
      },
      expect.objectContaining({ authorName: "Eddie", text: "Second" }),
    ]);
  }
  const [{ createdAt }] = commentsOn(card);
  expect(createdAt).toBeGreaterThanOrEqual(before);
  expect(createdAt).toBeLessThanOrEqual(Date.now());
});

test("only the author can edit a comment, which keeps its place", () => {
  const card = newCard();
  const mine = newComment(card, editor, "Mine");
  newComment(card, owner, "Later");
  expect(() => editComment(db, owner, mine, "X")).toThrow(
    "You can only edit your own comments.",
  );
  expect(() => editComment(db, viewer, mine, "X")).toThrow(Refused);
  for (const user of [invited, stranger]) {
    expect(editComment(db, user, mine, "X")).toBeNull();
  }
  // Saving the same text isn't an edit.
  expect(editComment(db, editor, mine, "Mine")).toBe(board);
  expect(commentsOn(card)[0]).toMatchObject({ text: "Mine", edited: false });
  expect(editComment(db, editor, mine, "Better")).toBe(board);
  expect(commentsOn(card)).toMatchObject([
    { text: "Better", edited: true },
    { text: "Later", edited: false },
  ]);
  expect(editComment(db, editor, "nope", "X")).toBeNull();
});

test("authors can delete their own comments, and the owner anyone's", () => {
  const card = newCard();
  const owners = newComment(card, owner);
  const first = newComment(card, editor);
  const second = newComment(card, editor);
  expect(() => deleteComment(db, editor, owners)).toThrow(
    "You can only delete your own comments.",
  );
  expect(() => deleteComment(db, viewer, first)).toThrow(Refused);
  for (const user of [invited, stranger]) {
    expect(deleteComment(db, user, first)).toBeNull();
  }
  expect(commentsOn(card)).toHaveLength(3);
  expect(deleteComment(db, editor, first)).toBe(board);
  expect(deleteComment(db, owner, second)).toBe(board);
  expect(deleteComment(db, owner, second)).toBeNull();
  expect(commentsOn(card).map(({ id }) => id)).toEqual([owners]);
});

test("comments stay when their author becomes a viewer or leaves", () => {
  const card = newCard();
  const comment = newComment(card, editor);
  setMemberRole(db, owner, board, editor, "viewer");
  expect(() => editComment(db, editor, comment, "X")).toThrow(Refused);
  expect(() => deleteComment(db, editor, comment)).toThrow(Refused);
  leaveBoard(db, editor, board);
  expect(editComment(db, editor, comment, "X")).toBeNull();
  expect(deleteComment(db, editor, comment)).toBeNull();
  expect(commentsOn(card)).toMatchObject([{ authorName: "Eddie", text: "Hi" }]);
  expect(deleteComment(db, owner, comment)).toBe(board);
});

test("comments move with their card", () => {
  const card = newCard();
  newComment(card, editor);
  moveCard(db, owner, card, getBoard(db, owner, board)!.lists[1].id, null);
  expect(commentsOn(card)).toHaveLength(1);
});
