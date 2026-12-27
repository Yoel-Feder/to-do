import { randomUUID } from "node:crypto";
import type Database from "better-sqlite3";
import { boardOfCard, boardOfList, changeBoard } from "./access";
import { listAssignees, type Assignee } from "./assignees";
import { maxCardTitle, maxDescription } from "./card-options";
import type { ChecklistItem } from "./checklist";
import { listComments, type Comment } from "./comments";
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
  assignees: Assignee[];
  comments: Comment[];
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
 * The board's cards in order, by the id of their list. Doesn't check who is
 * asking: the caller must.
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
    const card = {
      id,
      title,
      description,
      dueDate,
      labels: [],
      checklist: [],
      assignees: [],
      comments: [],
    };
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
  for (const { cardId, id, name } of listAssignees(db, boardId)) {
    cards.get(cardId)?.assignees.push({ id, name });
  }
  for (const { cardId, ...comment } of listComments(db, boardId)) {
    cards.get(cardId)?.comments.push(comment);
  }
  return byList;
}

// The functions below return the id of the board they changed, or null if the
// user has no such card or list. They throw `Refused` if they can only view it.

/** Adds the card at the bottom of the list. */
export function addCard(
  db: Database.Database,
  userId: string,
  listId: string,
  title: string,
) {
  return changeBoard(db, userId, "editor", () => boardOfList(db, listId), () => {
    db.prepare(
      `insert into card (id, listId, title, position)
       select ?, ?, ?, coalesce(max(position) + 1, 0)
       from card where listId = ?`,
    ).run(randomUUID(), listId, title, listId);
  });
}

export function updateCard(
  db: Database.Database,
  userId: string,
  id: string,
  { title, description, dueDate }: CardDetails,
) {
  return changeBoard(db, userId, "editor", () => boardOfCard(db, id), () => {
    db.prepare(
      "update card set title = ?, description = ?, dueDate = ? where id = ?",
    ).run(title, description, dueDate, id);
  });
}

/** Also deletes the card's checklist and comments. */
export function deleteCard(db: Database.Database, userId: string, id: string) {
  return changeBoard(db, userId, "editor", () => boardOfCard(db, id), () => {
    db.prepare("delete from card where id = ?").run(id);
  });
}

/**
 * Moves the card to a list on the same board: above the card `beforeId`, or to
 * the bottom if that is null or no longer there.
 */
export function moveCard(
  db: Database.Database,
  userId: string,
  id: string,
  listId: string,
  beforeId: string | null,
) {
  return changeBoard(db, userId, "editor", () => boardOfCard(db, id), (boardId) => {
    if (boardOfList(db, listId) !== boardId) return false;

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
  });
}
