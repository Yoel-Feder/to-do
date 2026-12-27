import Database from "better-sqlite3";
import { getMigrations } from "better-auth/db/migration";
import { beforeEach, expect, test } from "vitest";
import {
  createBoard,
  deleteBoard,
  getBoard,
  listBoards,
  parseBoardName,
  renameBoard,
} from "./boards";
import { addCard, moveCard, parseCardTitle, renameCard } from "./cards";
import { createAuth } from "./create-auth";
import { applySchema, changes } from "./schema";
import { findTemplate, templates } from "./templates";

let db: Database.Database;
let ada: string;
let bob: string;

beforeEach(async () => {
  db = new Database(":memory:");
  const auth = createAuth(db);
  await (await getMigrations(auth.options)).runMigrations();
  const signUp = async (name: string) => {
    const body = { name, email: `${name}@example.com`, password: "correct-horse" };
    return (await auth.api.signUpEmail({ body })).user.id;
  };
  // Accounts exist before the board tables do, as on a real upgrade.
  ada = await signUp("ada");
  bob = await signUp("bob");
  applySchema(db);
});

const countRows = (table: string) =>
  (db.prepare(`select count(*) as n from ${table}`).get() as { n: number }).n;

test("applying the schema keeps accounts and boards, and can be repeated", () => {
  createBoard(db, ada, "Work", []);
  applySchema(db);
  expect(countRows("user")).toBe(2);
  expect(listBoards(db, ada)).toHaveLength(1);
});

test.each(templates)("the $name template creates its lists in order", (template) => {
  const id = createBoard(db, ada, "Work", template.lists);
  const board = getBoard(db, ada, id);
  expect(board?.name).toBe("Work");
  expect(board?.lists.map((list) => list.name)).toEqual(template.lists);
});

test("unknown templates are not found", () => {
  expect(findTemplate("nope")).toBeUndefined();
  expect(findTemplate(null)).toBeUndefined();
});

test("names are trimmed, and empty or long ones refused", () => {
  expect(parseBoardName("  Work ")).toBe("Work");
  expect(parseBoardName("x".repeat(100))).toHaveLength(100);
  for (const bad of ["", "   ", "x".repeat(101), null, 5]) {
    expect(parseBoardName(bad)).toBeNull();
  }
});

test("a user can have several boards, listed oldest first", () => {
  createBoard(db, ada, "Work", []);
  createBoard(db, ada, "Home", []);
  expect(listBoards(db, ada).map((board) => board.name)).toEqual(["Work", "Home"]);
});

test("nobody can see, rename or delete another user's board", () => {
  const id = createBoard(db, ada, "Private", ["Secret"]);
  expect(listBoards(db, bob)).toEqual([]);
  expect(getBoard(db, bob, id)).toBeNull();
  expect(renameBoard(db, bob, id, "Taken")).toBe(false);
  expect(deleteBoard(db, bob, id)).toBe(false);
  expect(getBoard(db, ada, id)?.name).toBe("Private");
});

test("owners can rename and delete, and deleting removes the lists", () => {
  const id = createBoard(db, ada, "Work", ["To do"]);
  expect(renameBoard(db, ada, id, "Job")).toBe(true);
  expect(getBoard(db, ada, id)?.name).toBe("Job");
  expect(deleteBoard(db, ada, id)).toBe(true);
  expect(getBoard(db, ada, id)).toBeNull();
  expect(countRows("list")).toBe(0);
});

const cardTitles = (userId: string, boardId: string) =>
  getBoard(db, userId, boardId)?.lists.map((list) =>
    list.cards.map((card) => card.title),
  );

test("cards keep their order and stay in their own list", () => {
  const id = createBoard(db, ada, "Work", ["To do", "Doing", "Done"]);
  const [toDo, doing] = getBoard(db, ada, id)!.lists;
  expect(addCard(db, ada, toDo.id, "First")).toBe(id);
  addCard(db, ada, doing.id, "Elsewhere");
  addCard(db, ada, toDo.id, "Second");
  addCard(db, ada, toDo.id, "Third");
  expect(cardTitles(ada, id)).toEqual([
    ["First", "Second", "Third"],
    ["Elsewhere"],
    [],
  ]);
});

test("card titles are trimmed, and empty or long ones refused", () => {
  expect(parseCardTitle("  Buy milk ")).toBe("Buy milk");
  expect(parseCardTitle("x".repeat(200))).toHaveLength(200);
  for (const bad of ["", "   ", "x".repeat(201), null, 5]) {
    expect(parseCardTitle(bad)).toBeNull();
  }
});

test("nobody can add a card to another user's list, or to a missing one", () => {
  const id = createBoard(db, ada, "Private", ["To do"]);
  const [list] = getBoard(db, ada, id)!.lists;
  expect(addCard(db, bob, list.id, "Intruder")).toBeNull();
  expect(addCard(db, ada, "nope", "Lost")).toBeNull();
  expect(countRows("card")).toBe(0);
});

test("deleting a board removes its cards and no others", () => {
  const work = createBoard(db, ada, "Work", ["To do"]);
  const home = createBoard(db, ada, "Home", ["To do"]);
  for (const id of [work, home]) {
    addCard(db, ada, getBoard(db, ada, id)!.lists[0].id, "Task");
  }
  deleteBoard(db, ada, work);
  expect(countRows("card")).toBe(1);
  expect(cardTitles(ada, home)).toEqual([["Task"]]);
});

test("upgrading from version 1 keeps accounts and boards, and allows cards", () => {
  // Go back to a database from before cards existed.
  db.exec("drop table card; drop table list; drop table board;");
  db.exec(changes[0]);
  db.pragma("user_version = 1");
  const id = createBoard(db, ada, "Work", ["To do", "Done"]);
  const lists = db.prepare("select id, name from list order by position").all();

  applySchema(db);

  expect(countRows("user")).toBe(2);
  const board = getBoard(db, ada, id)!;
  expect(board.name).toBe("Work");
  expect(board.lists.map(({ id, name }) => ({ id, name }))).toEqual(lists);
  addCard(db, ada, board.lists[0].id, "New");
  expect(cardTitles(ada, id)).toEqual([["New"], []]);
});

test("owners can edit a card, which keeps its place; nobody else can", () => {
  const id = createBoard(db, ada, "Work", ["To do"]);
  const [list] = getBoard(db, ada, id)!.lists;
  for (const title of ["One", "Two", "Three"]) addCard(db, ada, list.id, title);
  const two = getBoard(db, ada, id)!.lists[0].cards[1];
  expect(renameCard(db, ada, two.id, "Changed")).toBe(id);
  expect(renameCard(db, bob, two.id, "Hijacked")).toBeNull();
  expect(renameCard(db, ada, "nope", "Lost")).toBeNull();
  expect(cardTitles(ada, id)).toEqual([["One", "Changed", "Three"]]);
});

/** A board of Ada's with cards A, B and C in the first of its two lists. */
function boardWithCards() {
  const id = createBoard(db, ada, "Work", ["To do", "Doing"]);
  const [toDo, doing] = getBoard(db, ada, id)!.lists;
  for (const title of ["A", "B", "C"]) addCard(db, ada, toDo.id, title);
  const [a, b, c] = getBoard(db, ada, id)!.lists[0].cards;
  return { id, toDo, doing, a, b, c };
}

test("cards move to another list, at the bottom or above a given card", () => {
  const { id, toDo, doing, a, b, c } = boardWithCards();
  expect(moveCard(db, ada, a.id, doing.id, null)).toBe(id);
  expect(cardTitles(ada, id)).toEqual([["B", "C"], ["A"]]);
  moveCard(db, ada, c.id, doing.id, a.id);
  expect(cardTitles(ada, id)).toEqual([["B"], ["C", "A"]]);
  moveCard(db, ada, b.id, doing.id, "gone");
  expect(cardTitles(ada, id)).toEqual([[], ["C", "A", "B"]]);
  // New cards still go to the bottom.
  addCard(db, ada, doing.id, "New");
  addCard(db, ada, toDo.id, "First");
  expect(cardTitles(ada, id)).toEqual([["First"], ["C", "A", "B", "New"]]);
});

test("cards can be reordered within a list", () => {
  const { id, toDo, a, c } = boardWithCards();
  moveCard(db, ada, c.id, toDo.id, a.id);
  expect(cardTitles(ada, id)).toEqual([["C", "A", "B"], []]);
  moveCard(db, ada, c.id, toDo.id, null);
  expect(cardTitles(ada, id)).toEqual([["A", "B", "C"], []]);
});

test("cards can't be moved by others, or onto another board", () => {
  const { id, doing, a } = boardWithCards();
  const bobs = createBoard(db, bob, "Bob's", ["To do"]);
  const other = createBoard(db, ada, "Other", ["To do"]);
  const listOf = (user: string, board: string) =>
    getBoard(db, user, board)!.lists[0].id;
  expect(moveCard(db, bob, a.id, doing.id, null)).toBeNull();
  expect(moveCard(db, bob, a.id, listOf(bob, bobs), null)).toBeNull();
  expect(moveCard(db, ada, a.id, listOf(bob, bobs), null)).toBeNull();
  expect(moveCard(db, ada, a.id, listOf(ada, other), null)).toBeNull();
  expect(moveCard(db, ada, a.id, "nope", null)).toBeNull();
  expect(cardTitles(ada, id)).toEqual([["A", "B", "C"], []]);
});
