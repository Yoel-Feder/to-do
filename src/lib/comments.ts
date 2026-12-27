import { randomUUID } from "node:crypto";
import type Database from "better-sqlite3";
import { boardOfCard, changeBoard, findRole, Refused } from "./access";
import { maxComment } from "./card-options";
import { notify } from "./notifications";

/** `createdAt` is in milliseconds. The author may have left the board since. */
export type Comment = {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt: number;
  edited: boolean;
};

/** The tidied text, or null if it is empty or too long. */
export function parseComment(value: unknown) {
  if (typeof value !== "string") return null;
  // Forms send line breaks as \r\n.
  const text = value.replace(/\r\n?/g, "\n").trim();
  return text && text.length <= maxComment ? text : null;
}

/**
 * The comments on the board's cards, oldest first. Doesn't check who is
 * asking: the caller must.
 */
export function listComments(db: Database.Database, boardId: string) {
  const rows = db
    .prepare(
      `select cardId, comment.id, user.id as authorId, user.name as authorName,
         text, comment.createdAt, editedAt is not null as edited
       from comment
       join card on card.id = comment.cardId
       join list on list.id = card.listId
       join user on user.id = comment.userId
       where list.boardId = ?
       -- The clock can be set back, but rowid only goes up.
       order by comment.rowid`,
    )
    .all(boardId) as (Omit<Comment, "edited"> & {
    cardId: string;
    edited: number;
  })[];
  return rows.map((row) => ({ ...row, edited: row.edited === 1 }));
}

// The functions below return the id of the board they changed, or null if the
// user has no such card or comment. They throw `Refused` if the user can only
// view it, or if the comment isn't theirs to change.

/** Also tells everyone who is assigned to the card. */
export function addComment(
  db: Database.Database,
  userId: string,
  cardId: string,
  text: string,
) {
  return changeBoard(db, userId, "editor", () => boardOfCard(db, cardId), (boardId) => {
    const commentId = randomUUID();
    db.prepare(
      `insert into comment (id, cardId, userId, text, createdAt)
       values (?, ?, ?, ?, ?)`,
    ).run(commentId, cardId, userId, text, Date.now());
    const assigned = db
      .prepare("select userId as id from cardMember where cardId = ?")
      .all(cardId) as { id: string }[];
    for (const { id } of assigned) {
      notify(db, id, userId, boardId, "commented", { cardId, commentId });
    }
  });
}

/** Only for the author: even the owner can't put words in someone's mouth. */
export function editComment(
  db: Database.Database,
  userId: string,
  id: string,
  text: string,
) {
  return changeComment(db, userId, id, (authorId) => {
    if (authorId !== userId) {
      throw new Refused("You can only edit your own comments.");
    }
    // Saving it unchanged doesn't make it an edited comment.
    db.prepare(
      "update comment set text = ?, editedAt = ? where id = ? and text <> ?",
    ).run(text, Date.now(), id, text);
  });
}

/** For the author, and for the board's owner. */
export function deleteComment(
  db: Database.Database,
  userId: string,
  id: string,
) {
  return changeComment(db, userId, id, (authorId, boardId) => {
    if (authorId !== userId && findRole(db, userId, boardId) !== "owner") {
      throw new Refused("You can only delete your own comments.");
    }
    db.prepare("delete from comment where id = ?").run(id);
  });
}

function changeComment(
  db: Database.Database,
  userId: string,
  id: string,
  change: (authorId: string, boardId: string) => void,
) {
  const find = () =>
    db.prepare("select cardId, userId from comment where id = ?").get(id) as
      | { cardId: string; userId: string }
      | undefined;
  const findBoardId = () => {
    const comment = find();
    return comment ? boardOfCard(db, comment.cardId) : null;
  };
  return changeBoard(db, userId, "editor", findBoardId, (boardId) =>
    change(find()!.userId, boardId),
  );
}
