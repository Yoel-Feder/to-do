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

/**
 * Moves the card to a list on the same board: above the card `beforeId`, or to
 * the bottom if that is null or no longer there. Returns the board's id, or
 * null if the user has no such card and list.
 */
export function moveCard(
  db: Database.Database,
  userId: string,
  id: string,
  listId: string,
  beforeId: string | null,
) {
  return db
    .transaction(() => {
      const board = db
        .prepare(
          `select board.id from card
           join list source on source.id = card.listId
           join board on board.id = source.boardId
           join list target on target.boardId = board.id
           where card.id = ? and target.id = ? and board.userId = ?`,
        )
        .get(id, listId, userId) as { id: string } | undefined;
      if (!board) return null;

      const ids = listCards(db, listId)
        .map((card) => card.id)
        .filter((other) => other !== id);
      const index = beforeId === null ? -1 : ids.indexOf(beforeId);
      ids.splice(index < 0 ? ids.length : index, 0, id);

      const place = db.prepare(
        "update card set listId = ?, position = ? where id = ?",
      );
      ids.forEach((cardId, position) => place.run(listId, position, cardId));
      return board.id;
    })
    .immediate();
}
