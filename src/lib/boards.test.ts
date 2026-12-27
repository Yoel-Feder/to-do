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
import {
  addCard,
  deleteCard,
  moveCard,
  parseCardTitle,
  parseDescription,
  parseDueDate,
  reorderCard,
  updateCard,
} from "./cards";
import {
  addItem,
  deleteItem,
  editItem,
  parseItemText,
  setItemDone,
} from "./checklist";
import { boardColor, boardColors } from "./board-color";
import { createAuth } from "./create-auth";
import {
  createLabel,
  deleteLabel,
  parseLabelColor,
  parseLabelName,
  setCardLabel,
  updateLabel,
} from "./labels";
import { addList, deleteList, parseListName, renameList } from "./lists";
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

/** Replaces the board tables with empty ones from an earlier version. */
function goBackTo(version: number) {
  db.exec(
    `drop table checklistItem; drop table cardLabel; drop table label;
     drop table card; drop table list; drop table board;`,
  );
  for (const change of changes.slice(0, version)) db.exec(change);
  db.pragma(`user_version = ${version}`);
}

test("upgrading from version 1 keeps accounts and boards, and allows cards", () => {
  goBackTo(1);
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

const details = (title: string, description = "", dueDate: string | null = null) => ({
  title,
  description,
  dueDate,
});

test("owners can edit a card, which keeps its place; nobody else can", () => {
  const id = createBoard(db, ada, "Work", ["To do"]);
  const [list] = getBoard(db, ada, id)!.lists;
  for (const title of ["One", "Two", "Three"]) addCard(db, ada, list.id, title);
  const two = getBoard(db, ada, id)!.lists[0].cards[1];
  expect(updateCard(db, ada, two.id, details("Changed"))).toBe(id);
  expect(updateCard(db, bob, two.id, details("Hijacked"))).toBeNull();
  expect(updateCard(db, ada, "nope", details("Lost"))).toBeNull();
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

test("cards keep their order when they move to another list", () => {
  const { id, toDo, doing, a, b, c } = boardWithCards();
  expect(moveCard(db, ada, c.id, doing.id)).toBe(id);
  expect(cardTitles(ada, id)).toEqual([["A", "B"], ["C"]]);
  moveCard(db, ada, a.id, doing.id);
  expect(cardTitles(ada, id)).toEqual([["B"], ["A", "C"]]);
  moveCard(db, ada, b.id, doing.id);
  expect(cardTitles(ada, id)).toEqual([[], ["A", "B", "C"]]);
  // And back again.
  moveCard(db, ada, b.id, toDo.id);
  moveCard(db, ada, a.id, toDo.id);
  expect(cardTitles(ada, id)).toEqual([["A", "B"], ["C"]]);
  // New cards still go to the bottom.
  addCard(db, ada, toDo.id, "New");
  moveCard(db, ada, c.id, toDo.id);
  expect(cardTitles(ada, id)).toEqual([["A", "B", "C", "New"], []]);
});

test("cards can be reordered within a list, and keep that order elsewhere", () => {
  const { id, doing, a, b, c } = boardWithCards();
  expect(reorderCard(db, ada, c.id, a.id)).toBe(id);
  expect(cardTitles(ada, id)).toEqual([["C", "A", "B"], []]);
  for (const card of [b, a, c]) moveCard(db, ada, card.id, doing.id);
  expect(cardTitles(ada, id)).toEqual([[], ["C", "A", "B"]]);
  reorderCard(db, ada, c.id, null);
  expect(cardTitles(ada, id)).toEqual([[], ["A", "B", "C"]]);
  reorderCard(db, ada, a.id, "gone");
  expect(cardTitles(ada, id)).toEqual([[], ["B", "C", "A"]]);
});

test("reordering one list leaves the others as they are", () => {
  const { id, doing, a, b, c } = boardWithCards();
  for (const title of ["X", "Y"]) addCard(db, ada, doing.id, title);
  moveCard(db, ada, b.id, doing.id);
  reorderCard(db, ada, c.id, a.id);
  expect(cardTitles(ada, id)).toEqual([["C", "A"], ["B", "X", "Y"]]);
  expect(reorderCard(db, bob, a.id, c.id)).toBeNull();
  expect(cardTitles(ada, id)).toEqual([["C", "A"], ["B", "X", "Y"]]);
});

test.each([3, 4])("upgrading from version %i puts cards in the order they were added", (version) => {
  goBackTo(version);
  const id = createBoard(db, ada, "Work", ["To do", "Doing"]);
  const lists = db.prepare("select id from list order by position").all() as {
    id: string;
  }[];
  // B was moved to the other list and back, so it lost its place.
  const add = db.prepare(
    "insert into card (id, listId, title, position) values (?, ?, ?, ?)",
  );
  add.run("a", lists[0].id, "A", 0);
  add.run("b", lists[0].id, "B", 2);
  add.run("c", lists[0].id, "C", 1);
  add.run("x", lists[1].id, "X", 0);

  applySchema(db);

  expect(cardTitles(ada, id)).toEqual([["A", "B", "C"], ["X"]]);
  const places = db.prepare("select distinct position from card").all();
  expect(places).toHaveLength(4);
  for (const card of ["c", "a", "b"]) moveCard(db, ada, card, lists[1].id);
  expect(cardTitles(ada, id)).toEqual([[], ["A", "B", "C", "X"]]);

  // It only happens once, so an order made by hand afterwards stays.
  reorderCard(db, ada, "x", "a");
  applySchema(db);
  expect(cardTitles(ada, id)).toEqual([[], ["X", "A", "B", "C"]]);
});

test("cards can't be moved by others, or onto another board", () => {
  const { id, doing, a } = boardWithCards();
  const bobs = createBoard(db, bob, "Bob's", ["To do"]);
  const other = createBoard(db, ada, "Other", ["To do"]);
  const listOf = (user: string, board: string) =>
    getBoard(db, user, board)!.lists[0].id;
  expect(moveCard(db, bob, a.id, doing.id)).toBeNull();
  expect(moveCard(db, bob, a.id, listOf(bob, bobs))).toBeNull();
  expect(moveCard(db, ada, a.id, listOf(bob, bobs))).toBeNull();
  expect(moveCard(db, ada, a.id, listOf(ada, other))).toBeNull();
  expect(moveCard(db, ada, a.id, "nope")).toBeNull();
  expect(cardTitles(ada, id)).toEqual([["A", "B", "C"], []]);
});

test("upgrading from version 2 keeps cards, which start without details", () => {
  goBackTo(2);
  const id = createBoard(db, ada, "Work", ["To do"]);
  const list = db.prepare("select id from list").get() as { id: string };
  addCard(db, ada, list.id, "Old");

  applySchema(db);

  expect(getBoard(db, ada, id)?.lists[0].cards).toEqual([
    {
      id: expect.any(String),
      ...details("Old"),
      labels: [],
      checklist: [],
      position: expect.any(Number),
    },
  ]);
});

const cardsOf = (boardId: string) =>
  getBoard(db, ada, boardId)!.lists.flatMap((list) => list.cards);

test("a description and due date can be saved and cleared", () => {
  const { id, a } = boardWithCards();
  const full = details("A", "Line one\nLine two", "2027-01-31");
  expect(updateCard(db, ada, a.id, full)).toBe(id);
  expect(cardsOf(id)[0]).toMatchObject(full);
  expect(cardsOf(id)[1]).toMatchObject(details("B"));
  updateCard(db, ada, a.id, details("A"));
  expect(cardsOf(id)[0]).toMatchObject(details("A"));
});

test("descriptions are tidied, and long ones refused", () => {
  expect(parseDescription("  one\r\ntwo ")).toBe("one\ntwo");
  expect(parseDescription("")).toBe("");
  expect(parseDescription("x".repeat(10_000))).toHaveLength(10_000);
  for (const bad of ["x".repeat(10_001), null, 5]) {
    expect(parseDescription(bad)).toBeNull();
  }
});

test("only real days are due dates", () => {
  expect(parseDueDate("")).toBeNull();
  expect(parseDueDate("2028-02-29")).toBe("2028-02-29");
  for (const bad of ["2027-02-29", "2027-13-01", "2027-1-1", "soon", null, 5]) {
    expect(parseDueDate(bad)).toBeUndefined();
  }
});

test("label names, colors and checklist items are checked", () => {
  expect(parseLabelName("  Urgent ")).toBe("Urgent");
  expect(parseItemText("  Milk ")).toBe("Milk");
  for (const bad of ["", "  ", null, 5]) {
    expect(parseLabelName(bad)).toBeNull();
    expect(parseItemText(bad)).toBeNull();
  }
  expect(parseLabelName("x".repeat(51))).toBeNull();
  expect(parseItemText("x".repeat(201))).toBeNull();
  expect(parseLabelColor("red")).toBe("red");
  expect(parseLabelColor("pink; display: none")).toBeNull();
});

const labelNames = (boardId: string) =>
  cardsOf(boardId).map((card) => card.labels.map((label) => label.name));

test("labels go on and off cards, and belong to the board", () => {
  const { id, a, b } = boardWithCards();
  expect(createLabel(db, ada, a.id, "Urgent", "red")).toBe(id);
  createLabel(db, ada, a.id, "Home", "blue");
  const [urgent, home] = getBoard(db, ada, id)!.labels;
  expect(urgent).toMatchObject({ name: "Urgent", color: "red" });
  expect(labelNames(id)).toEqual([["Urgent", "Home"], [], []]);

  // On the card in the board's order, whichever was put on first.
  setCardLabel(db, ada, b.id, home.id, true);
  expect(setCardLabel(db, ada, b.id, urgent.id, true)).toBe(id);
  setCardLabel(db, ada, b.id, urgent.id, true);
  setCardLabel(db, ada, a.id, home.id, false);
  expect(labelNames(id)).toEqual([["Urgent"], ["Urgent", "Home"], []]);

  expect(updateLabel(db, ada, urgent.id, "Now", "orange")).toBe(id);
  expect(cardsOf(id)[0].labels).toEqual([
    { id: urgent.id, name: "Now", color: "orange" },
  ]);
  expect(deleteLabel(db, ada, urgent.id)).toBe(id);
  expect(labelNames(id)).toEqual([[], ["Home"], []]);
  expect(countRows("cardLabel")).toBe(1);
});

test("a label can't go on a card of another board", () => {
  const { id, a } = boardWithCards();
  createLabel(db, ada, a.id, "Urgent", "red");
  const [label] = getBoard(db, ada, id)!.labels;
  const other = createBoard(db, ada, "Other", ["To do"]);
  addCard(db, ada, getBoard(db, ada, other)!.lists[0].id, "Task");
  expect(setCardLabel(db, ada, cardsOf(other)[0].id, label.id, true)).toBeNull();
  expect(labelNames(other)).toEqual([[]]);
  expect(getBoard(db, ada, other)?.labels).toEqual([]);
});

test("checklist items can be added, ticked, edited and deleted", () => {
  const { id, a } = boardWithCards();
  for (const text of ["One", "Two", "Three"]) {
    expect(addItem(db, ada, a.id, text)).toBe(id);
  }
  const [one, two, three] = cardsOf(id)[0].checklist;
  expect(setItemDone(db, ada, two.id, true)).toBe(id);
  expect(editItem(db, ada, three.id, "3")).toBe(id);
  expect(deleteItem(db, ada, one.id)).toBe(id);
  addItem(db, ada, a.id, "Four");
  expect(cardsOf(id)[0].checklist).toEqual([
    { id: two.id, text: "Two", done: true },
    { id: three.id, text: "3", done: false },
    { id: expect.any(String), text: "Four", done: false },
  ]);
  setItemDone(db, ada, two.id, false);
  expect(cardsOf(id)[0].checklist[0].done).toBe(false);
  expect(deleteItem(db, ada, one.id)).toBeNull();
});

test("nobody can change the details of another user's card", () => {
  const { id, a } = boardWithCards();
  createLabel(db, ada, a.id, "Urgent", "red");
  addItem(db, ada, a.id, "Item");
  const before = getBoard(db, ada, id)!;
  const [label] = before.labels;
  const [item] = before.lists[0].cards[0].checklist;

  expect(updateCard(db, bob, a.id, details("X", "X", "2027-01-01"))).toBeNull();
  expect(createLabel(db, bob, a.id, "X", "red")).toBeNull();
  expect(updateLabel(db, bob, label.id, "X", "blue")).toBeNull();
  expect(deleteLabel(db, bob, label.id)).toBeNull();
  expect(setCardLabel(db, bob, a.id, label.id, false)).toBeNull();
  expect(addItem(db, bob, a.id, "X")).toBeNull();
  expect(editItem(db, bob, item.id, "X")).toBeNull();
  expect(setItemDone(db, bob, item.id, true)).toBeNull();
  expect(deleteItem(db, bob, item.id)).toBeNull();
  expect(getBoard(db, ada, id)).toEqual(before);
});

test("details move with the card, and go when the board is deleted", () => {
  const { id, doing, a } = boardWithCards();
  updateCard(db, ada, a.id, details("A", "Notes", "2027-01-31"));
  createLabel(db, ada, a.id, "Urgent", "red");
  addItem(db, ada, a.id, "Item");
  const [before] = cardsOf(id);
  moveCard(db, ada, a.id, doing.id);
  expect(getBoard(db, ada, id)!.lists[1].cards).toEqual([before]);

  deleteBoard(db, ada, id);
  for (const table of ["card", "label", "cardLabel", "checklistItem"]) {
    expect(countRows(table)).toBe(0);
  }
});

const listNames = (boardId: string) =>
  getBoard(db, ada, boardId)?.lists.map((list) => list.name);

test("list names are trimmed, and empty or long ones refused", () => {
  expect(parseListName("  To do ")).toBe("To do");
  expect(parseListName("x".repeat(100))).toHaveLength(100);
  for (const bad of ["", "   ", "x".repeat(101), null, 5]) {
    expect(parseListName(bad)).toBeNull();
  }
});

test("lists can be added to a blank board, and go last", () => {
  const id = createBoard(db, ada, "Blank", []);
  for (const name of ["One", "Two", "Three"]) {
    expect(addList(db, ada, id, name)).toBe(id);
  }
  // Also after one in the middle is gone.
  deleteList(db, ada, getBoard(db, ada, id)!.lists[1].id);
  addList(db, ada, id, "Four");
  expect(listNames(id)).toEqual(["One", "Three", "Four"]);
});

test("a renamed list keeps its place and cards", () => {
  const { id, toDo } = boardWithCards();
  expect(renameList(db, ada, toDo.id, "Later")).toBe(id);
  expect(listNames(id)).toEqual(["Later", "Doing"]);
  expect(cardTitles(ada, id)).toEqual([["A", "B", "C"], []]);
});

test("deleting a list removes its cards and details, and no others", () => {
  const { id, toDo, doing, a, b } = boardWithCards();
  createLabel(db, ada, a.id, "Urgent", "red");
  addItem(db, ada, a.id, "Item");
  moveCard(db, ada, b.id, doing.id);
  expect(deleteList(db, ada, toDo.id)).toBe(id);
  expect(cardTitles(ada, id)).toEqual([["B"]]);
  expect(countRows("card")).toBe(1);
  expect(countRows("checklistItem")).toBe(0);
  expect(countRows("cardLabel")).toBe(0);
  // The label belongs to the board, so it stays.
  expect(countRows("label")).toBe(1);
  expect(deleteList(db, ada, toDo.id)).toBeNull();
});

test("nobody can change the lists of another user's board", () => {
  const { id, toDo } = boardWithCards();
  const before = getBoard(db, ada, id);
  expect(addList(db, bob, id, "X")).toBeNull();
  expect(addList(db, ada, "nope", "X")).toBeNull();
  expect(renameList(db, bob, toDo.id, "X")).toBeNull();
  expect(deleteList(db, bob, toDo.id)).toBeNull();
  expect(getBoard(db, ada, id)).toEqual(before);
});

test("owners can delete a card with its details; nobody else can", () => {
  const { id, toDo, a, b } = boardWithCards();
  createLabel(db, ada, b.id, "Urgent", "red");
  for (const card of [a, b]) addItem(db, ada, card.id, "Item");
  expect(deleteCard(db, bob, b.id)).toBeNull();
  expect(cardTitles(ada, id)).toEqual([["A", "B", "C"], []]);

  expect(deleteCard(db, ada, b.id)).toBe(id);
  expect(deleteCard(db, ada, b.id)).toBeNull();
  expect(cardTitles(ada, id)).toEqual([["A", "C"], []]);
  expect(countRows("checklistItem")).toBe(1);
  expect(countRows("cardLabel")).toBe(0);
  // The label belongs to the board, so it stays.
  expect(countRows("label")).toBe(1);

  // The gap it leaves doesn't upset the order.
  addCard(db, ada, toDo.id, "New");
  moveCard(db, ada, a.id, toDo.id);
  expect(cardTitles(ada, id)).toEqual([["A", "C", "New"], []]);
});

test("the list of boards counts each board's lists and cards", () => {
  const work = createBoard(db, ada, "Work", ["To do", "Done"]);
  createBoard(db, ada, "Empty", []);
  const [toDo, done] = getBoard(db, ada, work)!.lists;
  addCard(db, ada, toDo.id, "Report");
  addCard(db, ada, done.id, "Slides");
  addCard(db, ada, done.id, "Email");
  const cards = getBoard(db, ada, work)!.lists.flatMap((list) => list.cards);
  for (const [index, dueDate] of ["2027-01-31", "2027-02-01"].entries()) {
    const { id, title } = cards[index];
    updateCard(db, ada, id, { title, description: "", dueDate });
  }

  const boards = listBoards(db, ada);
  expect(boards).toMatchObject([
    { name: "Work", lists: 2, cards: 3 },
    { name: "Empty", lists: 0, cards: 0, dueDates: [] },
  ]);
  expect(boards[0].dueDates.toSorted()).toEqual(["2027-01-31", "2027-02-01"]);
});

test("a board always gets the same one of the colors", () => {
  const id = createBoard(db, ada, "Work", []);
  expect(boardColor(id)).toBe(boardColor(id));
  expect(boardColor(id)).toBeLessThan(boardColors);
  expect(boardColor("not hex")).toBe(0);
});
