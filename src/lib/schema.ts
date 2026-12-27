import type Database from "better-sqlite3";

// Schema changes in order. Never edit one that has been released: add another.
// The login tables are managed by Better Auth, see src/instrumentation.ts.
export const changes = [
  `create table board (
     id text primary key,
     userId text not null references user(id) on delete cascade,
     name text not null,
     createdAt integer not null
   );
   create index board_userId on board(userId);
   create table list (
     id text primary key,
     boardId text not null references board(id) on delete cascade,
     name text not null,
     position integer not null
   );
   create index list_boardId on list(boardId);`,
  `create table card (
     id text primary key,
     listId text not null references list(id) on delete cascade,
     title text not null,
     position integer not null
   );
   create index card_listId on card(listId);`,
  `alter table card add column description text not null default '';
   alter table card add column dueDate text;
   create table label (
     id text primary key,
     boardId text not null references board(id) on delete cascade,
     name text not null,
     color text not null
   );
   create index label_boardId on label(boardId);
   create table cardLabel (
     cardId text not null references card(id) on delete cascade,
     labelId text not null references label(id) on delete cascade,
     primary key (cardId, labelId)
   );
   create index cardLabel_labelId on cardLabel(labelId);
   create table checklistItem (
     id text primary key,
     cardId text not null references card(id) on delete cascade,
     text text not null,
     done integer not null default 0,
     position integer not null
   );
   create index checklistItem_cardId on checklistItem(cardId);`,
  // Places used to start from 0 in each list. Now no two cards share one, so
  // they can be compared between lists. Each list keeps the order it has.
  `update card set position = ranked.place
   from (
     select card.id, row_number() over (
       order by card.position, list.position, card.rowid
     ) as place
     from card join list on list.id = card.listId
   ) as ranked
   where ranked.id = card.id;`,
  // Cards moved before places were shared had already lost theirs. Put every
  // card back in the order it was added, which SQLite's rowid still tells.
  `update card set position = rowid;`,
  // The owner is still board.userId, so they are not in boardMember.
  `create table boardMember (
     boardId text not null references board(id) on delete cascade,
     userId text not null references user(id) on delete cascade,
     role text not null check (role in ('editor', 'viewer')),
     primary key (boardId, userId)
   );
   create index boardMember_userId on boardMember(userId);
   create table invitation (
     boardId text not null references board(id) on delete cascade,
     userId text not null references user(id) on delete cascade,
     role text not null check (role in ('editor', 'viewer')),
     primary key (boardId, userId)
   );
   create index invitation_userId on invitation(userId);`,
  // Who is assigned to a card. The owner can be too, and isn't in boardMember,
  // so taking someone off the board has to delete these itself.
  `create table cardMember (
     cardId text not null references card(id) on delete cascade,
     userId text not null references user(id) on delete cascade,
     primary key (cardId, userId)
   );
   create index cardMember_userId on cardMember(userId);`,
  // Comments stay when their author leaves the board.
  `create table comment (
     id text primary key,
     cardId text not null references card(id) on delete cascade,
     userId text not null references user(id) on delete cascade,
     text text not null,
     createdAt integer not null,
     editedAt integer
   );
   create index comment_cardId on comment(cardId);
   create index comment_userId on comment(userId);`,
  // The board's name is kept as it was, for people who can't see it any more.
  `create table notification (
     id text primary key,
     userId text not null references user(id) on delete cascade,
     actorId text not null references user(id) on delete cascade,
     boardId text not null references board(id) on delete cascade,
     boardName text not null,
     cardId text references card(id) on delete cascade,
     commentId text references comment(id) on delete cascade,
     kind text not null,
     role text,
     createdAt integer not null,
     readAt integer
   );
   create index notification_userId on notification(userId);
   create index notification_boardId on notification(boardId);
   create index notification_cardId on notification(cardId);
   create index notification_commentId on notification(commentId);`,
];

export function applySchema(database: Database.Database) {
  database.pragma("foreign_keys = ON");
  // "immediate" takes the write lock first, so two processes can't both apply.
  database
    .transaction(() => {
      const done = database.pragma("user_version", { simple: true }) as number;
      for (const change of changes.slice(done)) database.exec(change);
      if (done < changes.length) {
        database.pragma(`user_version = ${changes.length}`);
      }
    })
    .immediate();
}
