import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BoardHeader } from "@/components/board-header";
import { BoardLists } from "@/components/board-lists";
import { Members } from "@/components/members";
import { TopBar } from "@/components/top-bar";
import { requireUser } from "@/lib/auth";
import { getBoard } from "@/lib/boards";
import { db } from "@/lib/db";
import { live } from "@/lib/live";
import { listPeople } from "@/lib/members";

export const metadata: Metadata = { title: "Board" };

export default async function BoardPage({ params }: PageProps<"/boards/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const version = live.boards.version(id);
  const board = getBoard(db, user.id, id);
  const people = listPeople(db, user.id, id);
  if (!board || !people) notFound();
  const isOwner = board.role === "owner";
  const canEdit = board.role !== "viewer";

  return (
    <div className="board-page">
      <TopBar userName={user.name} />
      <main className="board">
        <BoardHeader id={board.id} name={board.name} isOwner={isOwner}>
          <Members
            boardId={board.id}
            userId={user.id}
            isOwner={isOwner}
            members={people.members}
            invited={people.invited}
          />
        </BoardHeader>
        {board.lists.length === 0 && (
          <p className="empty">
            This board has no lists yet.
            {canEdit && " Add your first one below."}
          </p>
        )}
        <BoardLists
          boardId={board.id}
          version={version}
          userId={user.id}
          lists={board.lists}
          labels={board.labels}
          members={people.members}
          role={board.role}
        />
      </main>
    </div>
  );
}
