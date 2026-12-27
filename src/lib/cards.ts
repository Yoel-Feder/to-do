import { randomUUID } from "node:crypto";
import type Database from "better-sqlite3";

export type Card = { id: string; title: string };

export const maxCardTitle = 200;

/** The tidied title, or null if it is empty or too long. */
export function parseCardTitle(value: unknown) {
  if (typeof value !== "string") return null;
  const title = value.trim();
  return title && title.length <= maxCardTitle ? title : null;
}

/** Doesn't check who owns the list: the caller must. */
export function listCards(db: Database.Database, listId: string) {
  return db
    .prepare("select id, title from card where listId = ? order by position")
    .all(listId) as Card[];
}

/**
 * Adds the card at the bottom of the list. Returns the id of the board it is
 * on, or null if the user has no such list.
 */
export function addCard(
  db: Database.Database,
  userId: string,
  listId: string,
  title: string,
) {
  // "immediate" so two cards added at once can't get the same position.
  return db
    .transaction(() => {
      const list = db
        .prepare(
          `select boardId from list join board on board.id = list.boardId
           where list.id = ? and board.userId = ?`,
        )
        .get(listId, userId) as { boardId: string } | undefined;
      if (!list) return null;

      db.prepare(
        `insert into card (id, listId, title, position)
         select ?, ?, ?, coalesce(max(position) + 1, 0)
         from card where listId = ?`,
      ).run(randomUUID(), listId, title, listId);
      return list.boardId;
    })
    .immediate();
}

/** Returns the id of the card's board, or null if the user has no such card. */
export function renameCard(
  db: Database.Database,
  userId: string,
  id: string,
  title: string,
) {
  const card = db
    .prepare(
      `update card set title = ?
       where id = ? and listId in (
         select list.id from list join board on board.id = list.boardId
         where board.userId = ?
       )
       returning (select boardId from list where list.id = card.listId) as boardId`,
    )
    .get(title, id, userId) as { boardId: string } | undefined;
  return card?.boardId ?? null;
}
