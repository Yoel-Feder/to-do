import { randomUUID } from "node:crypto";
import type Database from "better-sqlite3";
import { listCards, type Card } from "./cards";
import { listLabels } from "./labels";

export type Board = { id: string; name: string };
export type BoardSummary = Board & {
  lists: number;
  cards: number;
  /** One for every card that has a due date. */
  dueDates: string[];
};
export type List = { id: string; name: string; cards: Card[] };

export const maxBoardName = 100;

/** The tidied name, or null if it is empty or too long. */
export function parseBoardName(value: unknown) {
  if (typeof value !== "string") return null;
  const name = value.trim();
  return name && name.length <= maxBoardName ? name : null;
}

// Every function takes the user's id and only touches boards they own.

export function listBoards(db: Database.Database, userId: string) {
  const boards = db
    .prepare(
      `select id, name,
         (select count(*) from list where boardId = board.id) as lists,
         (select count(*) from card join list on list.id = card.listId
           where boardId = board.id) as cards,
         (select group_concat(dueDate) from card join list on list.id = card.listId
           where boardId = board.id) as dueDates
       from board where userId = ? order by createdAt, rowid`,
    )
    .all(userId) as (Omit<BoardSummary, "dueDates"> & {
    dueDates: string | null;
  })[];
  return boards.map((board): BoardSummary => ({
    ...board,
    dueDates: board.dueDates?.split(",") ?? [],
  }));
}

export function getBoard(db: Database.Database, userId: string, id: string) {
  const board = db
    .prepare("select id, name from board where id = ? and userId = ?")
    .get(id, userId) as Board | undefined;
  if (!board) return null;

  const lists = db
    .prepare("select id, name from list where boardId = ? order by position")
    .all(id) as Omit<List, "cards">[];
  const cards = listCards(db, id);
  return {
    ...board,
    labels: listLabels(db, id),
    lists: lists.map((list): List => ({
      ...list,
      cards: cards.get(list.id) ?? [],
    })),
  };
}

export function createBoard(
  db: Database.Database,
  userId: string,
  name: string,
  listNames: string[],
) {
  const id = randomUUID();
  db.transaction(() => {
    db.prepare(
      "insert into board (id, userId, name, createdAt) values (?, ?, ?, ?)",
    ).run(id, userId, name, Date.now());
    const addList = db.prepare(
      "insert into list (id, boardId, name, position) values (?, ?, ?, ?)",
    );
    listNames.forEach((listName, position) =>
      addList.run(randomUUID(), id, listName, position),
    );
  })();
  return id;
}

/** Returns false if the user has no such board. */
export function renameBoard(
  db: Database.Database,
  userId: string,
  id: string,
  name: string,
) {
  return (
    db
      .prepare("update board set name = ? where id = ? and userId = ?")
      .run(name, id, userId).changes > 0
  );
}

/** Also removes the board's lists and cards. Returns false if the user has no such board. */
export function deleteBoard(db: Database.Database, userId: string, id: string) {
  return (
    db.prepare("delete from board where id = ? and userId = ?").run(id, userId)
      .changes > 0
  );
}
