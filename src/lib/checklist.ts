import { randomUUID } from "node:crypto";
import type Database from "better-sqlite3";
import { maxItemText } from "./card-options";
import { findCardBoard } from "./cards";

export type ChecklistItem = { id: string; text: string; done: boolean };

/** The tidied text, or null if it is empty or too long. */
export function parseItemText(value: unknown) {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text && text.length <= maxItemText ? text : null;
}

// Every function returns the id of the board it changed, or null if the user
// has no such card or item.

/** Adds the item at the bottom of the card's checklist. */
export function addItem(
  db: Database.Database,
  userId: string,
  cardId: string,
  text: string,
) {
  // "immediate" so two items added at once can't get the same position.
  return db
    .transaction(() => {
      const boardId = findCardBoard(db, userId, cardId);
      if (!boardId) return null;
      db.prepare(
        `insert into checklistItem (id, cardId, text, position)
         select ?, ?, ?, coalesce(max(position) + 1, 0)
         from checklistItem where cardId = ?`,
      ).run(randomUUID(), cardId, text, cardId);
      return boardId;
    })
    .immediate();
}

export function editItem(
  db: Database.Database,
  userId: string,
  id: string,
  text: string,
) {
  return changeItem(db, userId, id, () =>
    db.prepare("update checklistItem set text = ? where id = ?").run(text, id),
  );
}

export function setItemDone(
  db: Database.Database,
  userId: string,
  id: string,
  done: boolean,
) {
  return changeItem(db, userId, id, () =>
    db
      .prepare("update checklistItem set done = ? where id = ?")
      .run(done ? 1 : 0, id),
  );
}

export function deleteItem(db: Database.Database, userId: string, id: string) {
  return changeItem(db, userId, id, () =>
    db.prepare("delete from checklistItem where id = ?").run(id),
  );
}

/** Runs the change only if the item is on one of the user's boards. */
function changeItem(
  db: Database.Database,
  userId: string,
  id: string,
  change: () => void,
) {
  return db
    .transaction(() => {
      const item = db
        .prepare("select cardId from checklistItem where id = ?")
        .get(id) as { cardId: string } | undefined;
      const boardId = item ? findCardBoard(db, userId, item.cardId) : null;
      if (boardId) change();
      return boardId;
    })
    .immediate();
}
