import { randomUUID } from "node:crypto";
import type Database from "better-sqlite3";
import { maxListName } from "./card-options";

/** The tidied name, or null if it is empty or too long. */
export function parseListName(value: unknown) {
  if (typeof value !== "string") return null;
  const name = value.trim();
  return name && name.length <= maxListName ? name : null;
}

// Every function returns the id of the board it changed, or null if the user
// has no such board or list.

/** Adds the list after the board's other lists. */
export function addList(
  db: Database.Database,
  userId: string,
  boardId: string,
  name: string,
) {
  // "immediate" so two lists added at once can't get the same position.
  return db
    .transaction(() => {
      const board = db
        .prepare("select id from board where id = ? and userId = ?")
        .get(boardId, userId);
      if (!board) return null;

      db.prepare(
        `insert into list (id, boardId, name, position)
         select ?, ?, ?, coalesce(max(position) + 1, 0)
         from list where boardId = ?`,
      ).run(randomUUID(), boardId, name, boardId);
      return boardId;
    })
    .immediate();
}

export function renameList(
  db: Database.Database,
  userId: string,
  id: string,
  name: string,
) {
  const list = db
    .prepare(
      `update list set name = ?
       where id = ? and boardId in (select id from board where userId = ?)
       returning boardId`,
    )
    .get(name, id, userId) as { boardId: string } | undefined;
  return list?.boardId ?? null;
}

/** Also deletes the list's cards. */
export function deleteList(db: Database.Database, userId: string, id: string) {
  const list = db
    .prepare(
      `delete from list
       where id = ? and boardId in (select id from board where userId = ?)
       returning boardId`,
    )
    .get(id, userId) as { boardId: string } | undefined;
  return list?.boardId ?? null;
}
