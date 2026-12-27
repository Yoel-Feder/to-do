import { randomUUID } from "node:crypto";
import type Database from "better-sqlite3";
import { labelColors, maxLabelName, type LabelColor } from "./card-options";
import { findCardBoard } from "./cards";

export type Label = { id: string; name: string; color: LabelColor };

/** The tidied name, or null if it is empty or too long. */
export function parseLabelName(value: unknown) {
  if (typeof value !== "string") return null;
  const name = value.trim();
  return name && name.length <= maxLabelName ? name : null;
}

export function parseLabelColor(value: unknown) {
  return labelColors.find((color) => color === value) ?? null;
}

/** Doesn't check who owns the board: the caller must. */
export function listLabels(db: Database.Database, boardId: string) {
  return db
    .prepare("select id, name, color from label where boardId = ? order by rowid")
    .all(boardId) as Label[];
}

// The functions below return the id of the board they changed, or null if the
// user has no such card or label.

/** Adds a label to the card's board, and puts it on the card. */
export function createLabel(
  db: Database.Database,
  userId: string,
  cardId: string,
  name: string,
  color: LabelColor,
) {
  return db
    .transaction(() => {
      const boardId = findCardBoard(db, userId, cardId);
      if (!boardId) return null;

      const id = randomUUID();
      db.prepare(
        "insert into label (id, boardId, name, color) values (?, ?, ?, ?)",
      ).run(id, boardId, name, color);
      db.prepare("insert into cardLabel (cardId, labelId) values (?, ?)").run(
        cardId,
        id,
      );
      return boardId;
    })
    .immediate();
}

export function updateLabel(
  db: Database.Database,
  userId: string,
  id: string,
  name: string,
  color: LabelColor,
) {
  const label = db
    .prepare(
      `update label set name = ?, color = ?
       where id = ? and boardId in (select id from board where userId = ?)
       returning boardId`,
    )
    .get(name, color, id, userId) as { boardId: string } | undefined;
  return label?.boardId ?? null;
}

/** Also takes the label off every card. */
export function deleteLabel(db: Database.Database, userId: string, id: string) {
  const label = db
    .prepare(
      `delete from label
       where id = ? and boardId in (select id from board where userId = ?)
       returning boardId`,
    )
    .get(id, userId) as { boardId: string } | undefined;
  return label?.boardId ?? null;
}

/** Puts the label on the card, or takes it off. Both must be on the same board. */
export function setCardLabel(
  db: Database.Database,
  userId: string,
  cardId: string,
  labelId: string,
  on: boolean,
) {
  return db
    .transaction(() => {
      const boardId = findCardBoard(db, userId, cardId);
      const label = db
        .prepare("select 1 from label where id = ? and boardId = ?")
        .get(labelId, boardId);
      if (!label) return null;

      db.prepare(
        on
          ? "insert or ignore into cardLabel (cardId, labelId) values (?, ?)"
          : "delete from cardLabel where cardId = ? and labelId = ?",
      ).run(cardId, labelId);
      return boardId;
    })
    .immediate();
}
