import { randomUUID } from "node:crypto";
import type Database from "better-sqlite3";
import type { MemberRole } from "./roles";

type Kind =
  | "invited"
  | "accepted"
  | "declined"
  | "assigned"
  | "commented"
  | "role"
  | "removed";

export type Notification = {
  id: string;
  kind: Kind;
  actorName: string;
  boardId: string;
  boardName: string;
  cardId: string | null;
  cardTitle: string | null;
  role: MemberRole | null;
  /** In milliseconds. */
  createdAt: number;
  read: boolean;
};

/** What the bell shows. `version` is different whenever the rest is. */
export type Bell = {
  version: string;
  unread: number;
  notifications: Notification[];
};

/** Older ones than this many are thrown away. */
const maxKept = 50;

/**
 * Tells someone what `actorId` did, unless that is themselves. Call it in the
 * same transaction as the change it is about.
 */
export function notify(
  db: Database.Database,
  userId: string,
  actorId: string,
  boardId: string,
  kind: Kind,
  about: { cardId?: string; commentId?: string; role?: MemberRole } = {},
) {
  if (userId === actorId) return;
  db.prepare(
    `insert into notification
       (id, userId, actorId, boardId, boardName, cardId, commentId, kind, role, createdAt)
     select ?, ?, ?, id, name, ?, ?, ?, ?, ? from board where id = ?`,
  ).run(
    randomUUID(),
    userId,
    actorId,
    about.cardId ?? null,
    about.commentId ?? null,
    kind,
    about.role ?? null,
    Date.now(),
    boardId,
  );
  db.prepare(
    `delete from notification where userId = ? and rowid not in (
       select rowid from notification where userId = ?
       order by rowid desc limit ?
     )`,
  ).run(userId, userId, maxKept);
}

/** Takes back what is no longer true, such as a cancelled invitation. */
export function forgetInvitation(
  db: Database.Database,
  userId: string,
  boardId: string,
) {
  db.prepare(
    `delete from notification
     where userId = ? and boardId = ? and kind = 'invited'`,
  ).run(userId, boardId);
}

export function forgetAssigned(
  db: Database.Database,
  userId: string,
  cardId: string,
) {
  db.prepare(
    `delete from notification
     where userId = ? and cardId = ? and kind = 'assigned'`,
  ).run(userId, cardId);
}

/** For someone who can't open the board any more. */
export function forgetBoard(
  db: Database.Database,
  userId: string,
  boardId: string,
) {
  db.prepare("delete from notification where userId = ? and boardId = ?").run(
    userId,
    boardId,
  );
}

/** Says whether a page is up to date, without what the notifications say. */
export function bellVersion(db: Database.Database, userId: string) {
  const row = db
    .prepare(
      `select count(*) as count, total(readAt is null) as unread,
         total(createdAt) as times
       from notification where userId = ?`,
    )
    .get(userId) as { count: number; unread: number; times: number };
  return `${row.count}.${row.unread}.${row.times}`;
}

/** The user's own notifications, newest first. */
export function getBell(db: Database.Database, userId: string): Bell {
  const version = bellVersion(db, userId);
  const rows = db
    .prepare(
      `select notification.id, kind, user.name as actorName, boardId,
         boardName, cardId, card.title as cardTitle, role,
         notification.createdAt, readAt is not null as read
       from notification
       join user on user.id = notification.actorId
       left join card on card.id = notification.cardId
       where notification.userId = ? order by notification.rowid desc`,
    )
    .all(userId) as (Omit<Notification, "read"> & { read: number })[];
  const notifications = rows.map((row) => ({ ...row, read: row.read === 1 }));
  return {
    version,
    unread: notifications.filter(({ read }) => !read).length,
    notifications,
  };
}

/** Marks one of the user's own as read, or all of them if `id` is null. */
export function markRead(
  db: Database.Database,
  userId: string,
  id: string | null,
) {
  db.prepare(
    `update notification set readAt = ?
     where userId = ? and readAt is null and (? is null or id = ?)`,
  ).run(Date.now(), userId, id, id);
}
