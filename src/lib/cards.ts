import { randomUUID } from "node:crypto";
import type Database from "better-sqlite3";
import { maxCardTitle, maxDescription } from "./card-options";
import type { ChecklistItem } from "./checklist";
import { listLabels, type Label } from "./labels";

/** `dueDate` is a day like "2027-01-31", without a time. */
export type CardDetails = {
  title: string;
  description: string;
  dueDate: string | null;
};
export type Card = CardDetails & {
  id: string;
  labels: Label[];
  checklist: ChecklistItem[];
};

/** The tidied title, or null if it is empty or too long. */
export function parseCardTitle(value: unknown) {
  if (typeof value !== "string") return null;
  const title = value.trim();
  return title && title.length <= maxCardTitle ? title : null;
}

/** The tidied description, which may be empty, or null if it is too long. */
export function parseDescription(value: unknown) {
  if (typeof value !== "string") return null;
  // Forms send line breaks as \r\n.
  const description = value.replace(/\r\n?/g, "\n").trim();
  return description.length <= maxDescription ? description : null;
}

/** The day, null if it is left empty, or undefined if there is no such day. */
export function parseDueDate(value: unknown) {
  if (value === "") return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return undefined;
  }
  // February 30 turns into a day in March, or no date at all.
  const date = new Date(`${value}T00:00:00Z`);
  const isReal =
    !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
  return isReal ? value : undefined;
}

/**
 * The board's cards in order, by the id of their list. Doesn't check who owns
 * the board: the caller must.
 */
export function listCards(db: Database.Database, boardId: string) {
  const rows = db
    .prepare(
      `select card.id, listId, title, description, dueDate
       from card join list on list.id = card.listId
       where list.boardId = ? order by card.position`,
    )
    .all(boardId) as (CardDetails & { id: string; listId: string })[];
  const labelled = db
    .prepare(
      `select cardId, labelId from cardLabel
       join label on label.id = cardLabel.labelId where label.boardId = ?`,
    )
    .all(boardId) as { cardId: string; labelId: string }[];
  const items = db
    .prepare(
      `select item.id, cardId, text, done from checklistItem item
       join card on card.id = item.cardId join list on list.id = card.listId
       where list.boardId = ? order by item.position`,
    )
    .all(boardId) as {
    id: string;
    cardId: string;
    text: string;
    done: number;
  }[];

  const cards = new Map<string, Card>();
  const byList = new Map<string, Card[]>();
  for (const { id, listId, title, description, dueDate } of rows) {
    const card = { id, title, description, dueDate, labels: [], checklist: [] };
    cards.set(id, card);
    const list = byList.get(listId);
    if (list) list.push(card);
    else byList.set(listId, [card]);
  }
  // Every card shows its labels in the board's order.
  for (const label of listLabels(db, boardId)) {
    for (const { cardId, labelId } of labelled) {
      if (labelId === label.id) cards.get(cardId)?.labels.push(label);
    }
  }
  for (const { id, cardId, text, done } of items) {
    cards.get(cardId)?.checklist.push({ id, text, done: done === 1 });
  }
  return byList;
}

/** The id of the card's board, or null if the user has no such card. */
export function findCardBoard(
  db: Database.Database,
  userId: string,
  cardId: string,
) {
  const board = db
    .prepare(
      `select board.id from card join list on list.id = card.listId
       join board on board.id = list.boardId
       where card.id = ? and board.userId = ?`,
    )
    .get(cardId, userId) as { id: string } | undefined;
  return board?.id ?? null;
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
export function updateCard(
  db: Database.Database,
  userId: string,
  id: string,
  { title, description, dueDate }: CardDetails,
) {
  const card = db
    .prepare(
      `update card set title = ?, description = ?, dueDate = ?
       where id = ? and listId in (
         select list.id from list join board on board.id = list.boardId
         where board.userId = ?
       )
       returning (select boardId from list where list.id = card.listId) as boardId`,
    )
    .get(title, description, dueDate, id, userId) as
    | { boardId: string }
    | undefined;
  return card?.boardId ?? null;
}

/**
 * Also deletes the card's checklist. Returns the id of the board it was on, or
 * null if the user has no such card.
 */
export function deleteCard(db: Database.Database, userId: string, id: string) {
  return db
    .transaction(() => {
      const boardId = findCardBoard(db, userId, id);
      if (boardId) db.prepare("delete from card where id = ?").run(id);
      return boardId;
    })
    .immediate();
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

      const others = db
        .prepare(
          "select id from card where listId = ? and id <> ? order by position",
        )
        .all(listId, id) as { id: string }[];
      const ids = others.map((card) => card.id);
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
