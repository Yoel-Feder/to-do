import { randomUUID } from "node:crypto";
import type Database from "better-sqlite3";
import { boardOfList, changeBoard } from "./access";
import { maxListName } from "./card-options";

/** The tidied name, or null if it is empty or too long. */
export function parseListName(value: unknown) {
  if (typeof value !== "string") return null;
  const name = value.trim();
  return name && name.length <= maxListName ? name : null;
}

// Every function returns the id of the board it changed, or null if the user
// has no such board or list. They throw `Refused` if the user can only view it.

/** Adds the list after the board's other lists. */
export function addList(
  db: Database.Database,
  userId: string,
  boardId: string,
  name: string,
) {
  return changeBoard(db, userId, "editor", () => boardId, () => {
    db.prepare(
      `insert into list (id, boardId, name, position)
       select ?, ?, ?, coalesce(max(position) + 1, 0)
       from list where boardId = ?`,
    ).run(randomUUID(), boardId, name, boardId);
  });
}

export function renameList(
  db: Database.Database,
  userId: string,
  id: string,
  name: string,
) {
  return changeBoard(db, userId, "editor", () => boardOfList(db, id), () => {
    db.prepare("update list set name = ? where id = ?").run(name, id);
  });
}

/** Also deletes the list's cards. */
export function deleteList(db: Database.Database, userId: string, id: string) {
  return changeBoard(db, userId, "editor", () => boardOfList(db, id), () => {
    db.prepare("delete from list where id = ?").run(id);
  });
}
