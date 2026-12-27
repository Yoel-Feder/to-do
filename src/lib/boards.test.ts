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
import { createAuth } from "./create-auth";
import { applySchema } from "./schema";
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
