import type Database from "better-sqlite3";
import type { MemberRole, Role } from "./roles";

/** The user can't do this. The message says why, in words meant for them. */
export class Refused extends Error {}

/** The user's role on the board, or null if there is no such board for them. */
export function findRole(
  db: Database.Database,
  userId: string,
  boardId: string,
): Role | null {
  const board = db
    .prepare(
      `select board.userId as ownerId, member.role
       from board left join boardMember member
         on member.boardId = board.id and member.userId = ?
       where board.id = ?`,
    )
    .get(userId, boardId) as
    | { ownerId: string; role: MemberRole | null }
    | undefined;
  if (!board) return null;
  return board.ownerId === userId ? "owner" : board.role;
}

/**
 * Every change to a board goes through here. Runs `change` if the user's role
 * allows it, and returns the board's id. Returns null if there is no such
 * board for the user, or if `change` returns false because something else is
 * missing. Throws `Refused` if they can see the board but not do this.
 */
export function changeBoard(
  db: Database.Database,
  userId: string,
  needed: "owner" | "editor",
  findBoardId: () => string | null,
  change: (boardId: string) => boolean | void,
) {
  // "immediate" takes the write lock first, so nothing changes in between.
  return db
    .transaction(() => {
      const boardId = findBoardId();
      const role = boardId === null ? null : findRole(db, userId, boardId);
      if (boardId === null || !role) return null;
      if (role === "viewer" && needed === "editor") {
        throw new Refused("You can only view this board.");
      }
      if (role !== "owner" && needed === "owner") {
        throw new Refused("Only the board’s owner can do this.");
      }
      return change(boardId) === false ? null : boardId;
    })
    .immediate();
}

// These find the board something is on. They don't check who is asking.

export function boardOfList(db: Database.Database, listId: string) {
  const list = db
    .prepare("select boardId from list where id = ?")
    .get(listId) as { boardId: string } | undefined;
  return list?.boardId ?? null;
}

export function boardOfCard(db: Database.Database, cardId: string) {
  const card = db
    .prepare(
      `select boardId from card join list on list.id = card.listId
       where card.id = ?`,
    )
    .get(cardId) as { boardId: string } | undefined;
  return card?.boardId ?? null;
}
