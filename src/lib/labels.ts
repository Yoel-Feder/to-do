import { randomUUID } from "node:crypto";
import type Database from "better-sqlite3";
import { boardOfCard, changeBoard } from "./access";
import { labelColors, maxLabelName, type LabelColor } from "./card-options";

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

/** Doesn't check who is asking: the caller must. */
export function listLabels(db: Database.Database, boardId: string) {
  return db
    .prepare("select id, name, color from label where boardId = ? order by rowid")
    .all(boardId) as Label[];
}

// The functions below return the id of the board they changed, or null if the
// user has no such card or label. They throw `Refused` if they can only view it.

/** Adds a label to the card's board, and puts it on the card. */
export function createLabel(
  db: Database.Database,
  userId: string,
  cardId: string,
  name: string,
  color: LabelColor,
) {
  return changeBoard(
    db,
    userId,
    "editor",
    () => boardOfCard(db, cardId),
    (boardId) => {
      const id = randomUUID();
      db.prepare(
        "insert into label (id, boardId, name, color) values (?, ?, ?, ?)",
      ).run(id, boardId, name, color);
      db.prepare("insert into cardLabel (cardId, labelId) values (?, ?)").run(
        cardId,
        id,
      );
    },
  );
}

export function updateLabel(
  db: Database.Database,
  userId: string,
  id: string,
  name: string,
  color: LabelColor,
) {
  return changeBoard(db, userId, "editor", () => boardOfLabel(db, id), () => {
    db.prepare("update label set name = ?, color = ? where id = ?").run(
      name,
      color,
      id,
    );
  });
}

/** Also takes the label off every card. */
export function deleteLabel(db: Database.Database, userId: string, id: string) {
  return changeBoard(db, userId, "editor", () => boardOfLabel(db, id), () => {
    db.prepare("delete from label where id = ?").run(id);
  });
}

/** Puts the label on the card, or takes it off. Both must be on the same board. */
export function setCardLabel(
  db: Database.Database,
  userId: string,
  cardId: string,
  labelId: string,
  on: boolean,
) {
  return changeBoard(
    db,
    userId,
    "editor",
    () => boardOfCard(db, cardId),
    (boardId) => {
      if (boardOfLabel(db, labelId) !== boardId) return false;
      db.prepare(
        on
          ? "insert or ignore into cardLabel (cardId, labelId) values (?, ?)"
          : "delete from cardLabel where cardId = ? and labelId = ?",
      ).run(cardId, labelId);
    },
  );
}

function boardOfLabel(db: Database.Database, id: string) {
  const label = db
    .prepare("select boardId from label where id = ?")
    .get(id) as { boardId: string } | undefined;
  return label?.boardId ?? null;
}
