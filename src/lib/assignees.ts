import type Database from "better-sqlite3";
import { boardOfCard, changeBoard, findRole, Refused } from "./access";
import { forgetAssigned, notify } from "./notifications";

/** Someone on the board who is assigned to a card. */
export type Assignee = { id: string; name: string };

/**
 * Who is assigned to the board's cards, in the order of its members. Doesn't
 * check who is asking: the caller must.
 */
export function listAssignees(db: Database.Database, boardId: string) {
  return db
    .prepare(
      `select cardId, user.id, user.name from cardMember
       join card on card.id = cardMember.cardId
       join list on list.id = card.listId
       join user on user.id = cardMember.userId
       left join boardMember member
         on member.boardId = list.boardId and member.userId = user.id
       where list.boardId = ?
       -- The owner has no row in boardMember, which puts them first.
       order by member.rowid`,
    )
    .all(boardId) as (Assignee & { cardId: string })[];
}

/**
 * Assigns someone on the board to the card, or takes them off it. Returns the
 * board's id, or null if the user has no such card. Throws `Refused` if the
 * user can only view it, or if the person to assign isn't on the board.
 */
export function setAssigned(
  db: Database.Database,
  userId: string,
  cardId: string,
  memberId: string,
  on: boolean,
) {
  return changeBoard(
    db,
    userId,
    "editor",
    () => boardOfCard(db, cardId),
    (boardId) => {
      if (on && !findRole(db, memberId, boardId)) {
        throw new Refused("This person is no longer on the board.");
      }
      const { changes } = db.prepare(
        on
          ? "insert or ignore into cardMember (cardId, userId) values (?, ?)"
          : "delete from cardMember where cardId = ? and userId = ?",
      ).run(cardId, memberId);
      if (!on) forgetAssigned(db, memberId, cardId);
      else if (changes > 0) {
        notify(db, memberId, userId, boardId, "assigned", { cardId });
      }
    },
  );
}
