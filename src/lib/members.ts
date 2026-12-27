import type Database from "better-sqlite3";
import { changeBoard, findRole, Refused } from "./access";
import { forgetBoard, forgetInvitation, notify } from "./notifications";
import type { MemberRole, Role } from "./roles";

/** `email` is only there for the board's owner. */
export type Person = { id: string; name: string; email?: string };
export type Member = Person & { role: Role };
export type Invited = Person & { role: MemberRole };
export type Invitation = {
  boardId: string;
  boardName: string;
  ownerName: string;
  role: MemberRole;
};

/** The tidied email, or null if it is empty or far too long. */
export function parseEmail(value: unknown) {
  if (typeof value !== "string") return null;
  // Accounts are saved with their email in lower case.
  const email = value.trim().toLowerCase();
  return email && email.length <= 320 ? email : null;
}

/**
 * Everyone on the board, the owner first, and who is invited, which only the
 * owner is told. Null if the user has no such board.
 */
export function listPeople(
  db: Database.Database,
  userId: string,
  boardId: string,
) {
  const role = findRole(db, userId, boardId);
  if (!role) return null;
  const isOwner = role === "owner";
  const columns = isOwner
    ? "user.id, user.name, user.email"
    : "user.id, user.name";

  const owner = db
    .prepare(
      `select ${columns}, 'owner' as role
       from board join user on user.id = board.userId where board.id = ?`,
    )
    .get(boardId) as Member;
  const others = db
    .prepare(
      `select ${columns}, role from boardMember
       join user on user.id = boardMember.userId
       where boardId = ? order by boardMember.rowid`,
    )
    .all(boardId) as Member[];
  const invited = isOwner
    ? (db
        .prepare(
          `select ${columns}, role from invitation
           join user on user.id = invitation.userId
           where boardId = ? order by invitation.rowid`,
        )
        .all(boardId) as Invited[])
    : [];
  return { members: [owner, ...others], invited };
}

/** The invitations waiting for the user's answer, oldest first. */
export function listInvitations(db: Database.Database, userId: string) {
  return db
    .prepare(
      `select board.id as boardId, board.name as boardName,
         user.name as ownerName, role
       from invitation join board on board.id = invitation.boardId
       join user on user.id = board.userId
       where invitation.userId = ? order by invitation.rowid`,
    )
    .all(userId) as Invitation[];
}

// The functions below return the id of the board they changed, or null if
// there is no such board, member or invitation for the user.

export function invite(
  db: Database.Database,
  userId: string,
  boardId: string,
  email: string,
  role: MemberRole,
) {
  return changeBoard(db, userId, "owner", () => boardId, () => {
    const person = db
      .prepare("select id, name from user where email = ?")
      .get(email) as { id: string; name: string } | undefined;
    if (!person) {
      throw new Refused("Nobody has signed up to Onward with this email.");
    }
    if (person.id === userId) {
      throw new Refused("This is your own email. You are already on the board.");
    }
    if (findRole(db, person.id, boardId)) {
      throw new Refused(`${person.name} is already on this board.`);
    }
    const { changes } = db
      .prepare(
        "insert or ignore into invitation (boardId, userId, role) values (?, ?, ?)",
      )
      .run(boardId, person.id, role);
    if (changes === 0) {
      throw new Refused(`${person.name} is already invited.`);
    }
    notify(db, person.id, userId, boardId, "invited");
  });
}

export function cancelInvitation(
  db: Database.Database,
  userId: string,
  boardId: string,
  invitedId: string,
) {
  return changeBoard(
    db,
    userId,
    "owner",
    () => boardId,
    () => takeInvitation(db, invitedId, boardId) !== null,
  );
}

/** Joins the board if the user accepts. Either way, the invitation is gone. */
export function answerInvitation(
  db: Database.Database,
  userId: string,
  boardId: string,
  accept: boolean,
) {
  return db
    .transaction(() => {
      const role = takeInvitation(db, userId, boardId);
      if (!role) return null;
      if (accept) {
        db.prepare(
          "insert into boardMember (boardId, userId, role) values (?, ?, ?)",
        ).run(boardId, userId, role);
      }
      const board = db
        .prepare("select userId as ownerId from board where id = ?")
        .get(boardId) as { ownerId: string };
      notify(
        db,
        board.ownerId,
        userId,
        boardId,
        accept ? "accepted" : "declined",
      );
      return boardId;
    })
    .immediate();
}

/** Deletes the invitation, and returns the role it was for. */
function takeInvitation(
  db: Database.Database,
  userId: string,
  boardId: string,
) {
  const invitation = db
    .prepare(
      "delete from invitation where boardId = ? and userId = ? returning role",
    )
    .get(boardId, userId) as { role: MemberRole } | undefined;
  if (invitation) forgetInvitation(db, userId, boardId);
  return invitation?.role ?? null;
}

export function setMemberRole(
  db: Database.Database,
  userId: string,
  boardId: string,
  memberId: string,
  role: MemberRole,
) {
  return changeBoard(db, userId, "owner", () => boardId, () => {
    const before = findRole(db, memberId, boardId);
    if (!before || before === "owner") return false;
    if (before === role) return;
    db.prepare(
      "update boardMember set role = ? where boardId = ? and userId = ?",
    ).run(role, boardId, memberId);
    notify(db, memberId, userId, boardId, "role", { role });
  });
}

export function removeMember(
  db: Database.Database,
  userId: string,
  boardId: string,
  memberId: string,
) {
  return changeBoard(
    db,
    userId,
    "owner",
    () => boardId,
    () => {
      if (!deleteMember(db, boardId, memberId)) return false;
      notify(db, memberId, userId, boardId, "removed");
    },
  );
}

/** The owner isn't a member who can leave: they can only delete the board. */
export function leaveBoard(
  db: Database.Database,
  userId: string,
  boardId: string,
) {
  return db
    .transaction(() => (deleteMember(db, boardId, userId) ? boardId : null))
    .immediate();
}

/**
 * Also takes them off the board's cards, and deletes what they were told about
 * the board. Call it inside a transaction.
 */
function deleteMember(
  db: Database.Database,
  boardId: string,
  memberId: string,
) {
  const { changes } = db
    .prepare("delete from boardMember where boardId = ? and userId = ?")
    .run(boardId, memberId);
  if (changes === 0) return false;
  db.prepare(
    `delete from cardMember where userId = ? and cardId in (
       select card.id from card join list on list.id = card.listId
       where boardId = ?
     )`,
  ).run(memberId, boardId);
  forgetBoard(db, memberId, boardId);
  return true;
}
