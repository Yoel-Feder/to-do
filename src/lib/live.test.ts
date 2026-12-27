import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import Database from "better-sqlite3";
import { getMigrations } from "better-auth/db/migration";
import { afterEach, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { WebSocket } from "ws";
import { createBoard, deleteBoard } from "./boards";
import { createAuth } from "./create-auth";
import { withKept } from "./kept";
import { LiveBoards } from "./live";
import { cutOff, isBehind } from "./live-messages";
import { createLiveServer } from "./live-server";
import {
  answerInvitation,
  invite,
  leaveBoard,
  removeMember,
  setMemberRole,
} from "./members";
import { placeCard } from "./place-card";
import { applySchema } from "./schema";

type User = { id: string; cookie: string };

let db: Database.Database;
let accounts: Buffer;
let auth: ReturnType<typeof createAuth>;
let live: LiveBoards;
let server: Server;
let host: string;
let owner: User;
let member: User;
let stranger: User;
let board: string;
let sockets: WebSocket[];

async function signUp(name: string): Promise<User> {
  const { headers, response } = await auth.api.signUpEmail({
    body: { name, email: `${name}@example.com`, password: "correct-horse" },
    returnHeaders: true,
  });
  const cookie = headers.getSetCookie().map((line) => line.split(";")[0]);
  return { id: response.user.id, cookie: cookie.join("; ") };
}

/** Making accounts is slow, so it's done once. */
beforeAll(async () => {
  db = new Database(":memory:");
  auth = createAuth(db);
  await (await getMigrations(auth.options)).runMigrations();
  applySchema(db);
  [owner, member, stranger] = await Promise.all(
    ["olive", "mia", "sam"].map(signUp),
  );
  accounts = db.serialize();
});

beforeEach(async () => {
  db = new Database(accounts);
  applySchema(db);
  live = new LiveBoards();
  auth = createAuth(db, () => live.recheck());
  board = createBoard(db, owner.id, "Trip", ["To do"]);
  invite(db, owner.id, board, "mia@example.com", "editor");
  answerInvitation(db, member.id, board, true);

  sockets = [];
  server = createServer();
  server.on("upgrade", createLiveServer(db, auth, live));
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  host = `127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterEach(() => {
  for (const socket of sockets) socket.terminate();
  server.close();
});

/** Opens a board like a browser does, and remembers what it is told. */
function open(
  cookie: string,
  boardId = board,
  headers: Record<string, string> = { origin: `http://${host}` },
) {
  const socket = new WebSocket(`ws://${host}/api/live?board=${boardId}`, {
    headers: { ...headers, cookie },
  });
  sockets.push(socket);
  const page = { socket, told: [] as string[], code: 0, error: "" };
  socket.on("message", (data) => page.told.push(String(data)));
  socket.on("close", (code) => (page.code = code));
  socket.on("error", (error) => (page.error = error.message));
  return page;
}

const until = (check: () => void) => vi.waitFor(check, { interval: 5 });
/** Waits until the server answered, and so has sent all before it. */
const settle = (page: ReturnType<typeof open>) =>
  new Promise((done) => page.socket.once("pong", done).ping());

test("everyone on the board is told when it changes", async () => {
  const pages = [open(owner.cookie), open(member.cookie)];
  await until(() => pages.forEach(({ told }) => expect(told).toHaveLength(1)));
  live.changed(board);
  await until(() => pages.forEach(({ told }) => expect(told).toHaveLength(2)));
  for (const { told } of pages) {
    expect(told[1]).toBe(live.version(board));
    expect(isBehind(told[0], told[1])).toBe(true);
  }
});

test("only that board is told", async () => {
  const other = createBoard(db, owner.id, "Other", []);
  const page = open(owner.cookie, other);
  await until(() => expect(page.told).toHaveLength(1));
  live.changed(board);
  await settle(page);
  expect(page.told).toHaveLength(1);
});

test("coming back tells of changes that were missed", async () => {
  const first = open(member.cookie);
  await until(() => expect(first.told).toHaveLength(1));
  first.socket.terminate();
  live.changed(board);
  const second = open(member.cookie);
  await until(() => expect(second.told).toHaveLength(1));
  expect(isBehind(first.told[0], second.told[0])).toBe(true);
});

test("people who aren't on the board are cut off and told nothing", async () => {
  invite(db, owner.id, board, "sam@example.com", "viewer");
  const pages = [
    open(stranger.cookie),
    open(owner.cookie, "no-such-board"),
    open(owner.cookie, ""),
  ];
  await until(() =>
    pages.forEach(({ code }) => expect(code).toBe(cutOff.notOnBoard)),
  );
  live.changed(board);
  for (const { told } of pages) expect(told).toEqual([]);
});

test("nobody can listen without being logged in", async () => {
  const pages = [open(""), open("better-auth.session_token=made-up.up")];
  await until(() =>
    pages.forEach(({ code }) => expect(code).toBe(cutOff.loggedOut)),
  );
  for (const { told } of pages) expect(told).toEqual([]);
});

test("the bell is told on any page, and only about its own user", async () => {
  const bell = (cookie: string) => {
    const socket = new WebSocket(`ws://${host}/api/live?bell=1`, {
      headers: { origin: `http://${host}`, cookie },
    });
    sockets.push(socket);
    const page = { told: [] as string[], code: 0 };
    socket.on("message", (data) => page.told.push(String(data)));
    socket.on("close", (code) => (page.code = code));
    return page;
  };
  const [mine, others, nobody] = [stranger.cookie, member.cookie, ""].map(bell);
  await until(() => expect(nobody.code).toBe(cutOff.loggedOut));
  await until(() => expect(mine.told).toHaveLength(1));
  await until(() => expect(others.told).toHaveLength(1));
  invite(db, owner.id, board, "sam@example.com", "viewer");
  live.changed(board);
  await until(() => expect(mine.told).toHaveLength(2));
  await until(() => expect(others.told).toHaveLength(2));
  expect(mine.told[1]).not.toBe(mine.told[0]);
  expect(others.told[1]).toBe(others.told[0]);
});

test("other websites can't listen", async () => {
  const pages = [
    open(owner.cookie, board, { origin: "https://evil.example" }),
    open(owner.cookie, board, { origin: "null" }),
    open(owner.cookie, board, {}),
  ];
  await until(() =>
    pages.forEach(({ error }) => expect(error).toContain("403")),
  );
  for (const { told } of pages) expect(told).toEqual([]);
});

test.each([
  ["removed", () => removeMember(db, owner.id, board, member.id)],
  ["leaving", () => leaveBoard(db, member.id, board)],
  ["the board is deleted", () => deleteBoard(db, owner.id, board)],
])("someone is cut off when %s", async (_what, change) => {
  const page = open(member.cookie);
  await until(() => expect(page.told).toHaveLength(1));
  change();
  live.changed(board);
  await until(() => expect(page.code).toBe(cutOff.notOnBoard));
  expect(page.told).toHaveLength(1);
});

test("becoming a viewer doesn't cut someone off", async () => {
  const page = open(member.cookie);
  await until(() => expect(page.told).toHaveLength(1));
  setMemberRole(db, owner.id, board, member.id, "viewer");
  live.changed(board);
  await until(() => expect(page.told).toHaveLength(2));
});

test("logging out cuts off that person only", async () => {
  const page = open(member.cookie);
  const others = open(owner.cookie);
  await until(() => expect(page.told).toHaveLength(1));
  await until(() => expect(others.told).toHaveLength(1));
  await auth.api.signOut({ headers: new Headers({ cookie: member.cookie }) });
  await until(() => expect(page.code).toBe(cutOff.loggedOut));
  await settle(others);
  expect(others.code).toBe(0);
});

test("a login that has run out is cut off at the next beat", async () => {
  const page = open(member.cookie);
  await until(() => expect(page.told).toHaveLength(1));
  live.beat();
  await until(() => expect(page.told).toHaveLength(2));
  db.prepare("update session set expiresAt = ? where userId = ?").run(
    new Date(Date.now() - 1000).toISOString(),
    member.id,
  );
  live.beat();
  await until(() => expect(page.code).toBe(cutOff.loggedOut));
});

test("a page is behind after a change or a restart of the server", () => {
  expect(isBehind("a.1", "a.2")).toBe(true);
  expect(isBehind("a.9", "a.10")).toBe(true);
  expect(isBehind("a.2", "a.2")).toBe(false);
  expect(isBehind("a.3", "a.2")).toBe(false);
  expect(isBehind("a.3", "b.0")).toBe(true);
});

test("what is being edited stays in its place when it is deleted", () => {
  const item = (id: string) => ({ id });
  const kept = [{ item: item("c"), before: ["a", "b"] }];
  const ids = (items: { id: string }[]) =>
    withKept(items, kept).map(({ id }) => id);
  expect(ids(["a", "b", "c", "d"].map(item))).toEqual(["a", "b", "c", "d"]);
  expect(ids(["b", "d"].map(item))).toEqual(["b", "c", "d"]);
  expect(ids(["d", "e"].map(item))).toEqual(["c", "d", "e"]);
  expect(ids([])).toEqual(["c"]);
});

/** "a: 1 2, b: 3" is list a with cards 1 and 2, and list b with card 3. */
const lists = (text: string) =>
  text.split(", ").map((part) => {
    const [id, cards] = part.split(":");
    const ids = cards.split(" ").filter(Boolean);
    return { id, cards: ids.map((card) => ({ id: card })) };
  });

test("a dropped card lands right on a board that changed meanwhile", () => {
  // Card 1 is dropped above 3. Someone added 5 and moved 2 away.
  expect(
    placeCard(lists("a:, b:1 3 4"), lists("a:1 2, b:5 3 4"), "1"),
  ).toEqual({ listId: "b", nextId: "3", lists: lists("a:2, b:5 1 3 4") });
  // The card below it is gone, so it goes above the next one.
  expect(placeCard(lists("a:1 2 3"), lists("a:3 1"), "1")).toEqual({
    listId: "a",
    nextId: "3",
    lists: lists("a:1 3"),
  });
  // At the bottom, below what was added there.
  expect(placeCard(lists("a:2 1"), lists("a:1 2 3"), "1")).toEqual({
    listId: "a",
    nextId: null,
    lists: lists("a:2 3 1"),
  });
});

test("dropping a card that is gone, or on a list that is, moves nothing", () => {
  expect(placeCard(lists("a:1 2"), lists("a:2"), "1")?.lists).toBeUndefined();
  expect(placeCard(lists("b:1"), lists("a:1"), "1")?.lists).toBeUndefined();
});
