import { randomUUID } from "node:crypto";
import type Database from "better-sqlite3";
import { changeBoard, findRole } from "./access";
import { listCards, type Card } from "./cards";
import { listLabels } from "./labels";
import type { Role } from "./roles";

export type Board = { id: string; name: string };
export type BoardSummary = Board & {
  role: Role;
  ownerName: string;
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

// Every function takes the user's id, and only touches boards they are on.

/** The boards the user owns or has joined, oldest first. */
export function listBoards(db: Database.Database, userId: string) {
  const boards = db
    .prepare(
      `select board.id, board.name, user.name as ownerName,
         iif(board.userId = @userId, 'owner', member.role) as role,
         (select count(*) from list where boardId = board.id) as lists,
         (select count(*) from card join list on list.id = card.listId
           where boardId = board.id) as cards,
         (select group_concat(dueDate) from card join list on list.id = card.listId
           where boardId = board.id) as dueDates
       from board join user on user.id = board.userId
       left join boardMember member
         on member.boardId = board.id and member.userId = @userId
       where board.userId = @userId or member.userId is not null
       order by board.createdAt, board.rowid`,
    )
    .all({ userId }) as (Omit<BoardSummary, "dueDates"> & {
    dueDates: string | null;
  })[];
  return boards.map((board): BoardSummary => ({
    ...board,
    dueDates: board.dueDates?.split(",") ?? [],
  }));
}

export function getBoard(db: Database.Database, userId: string, id: string) {
  const role = findRole(db, userId, id);
  if (!role) return null;

  const board = db
    .prepare("select id, name from board where id = ?")
    .get(id) as Board;

  const lists = db
    .prepare("select id, name from list where boardId = ? order by position")
    .all(id) as Omit<List, "cards">[];
  const cards = listCards(db, id);
  return {
    ...board,
    role,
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
  const changed = changeBoard(db, userId, "owner", () => id, () => {
    db.prepare("update board set name = ? where id = ?").run(name, id);
  });
  return changed !== null;
}

/**
 * Also removes the board's lists, cards, members and invitations. Returns
 * false if the user has no such board.
 */
export function deleteBoard(db: Database.Database, userId: string, id: string) {
  const changed = changeBoard(db, userId, "owner", () => id, () => {
    db.prepare("delete from board where id = ?").run(id);
  });
  return changed !== null;
}
