import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BoardHeader } from "@/components/board-header";
import { BoardLists } from "@/components/board-lists";
import { TopBar } from "@/components/top-bar";
import { requireUser } from "@/lib/auth";
import { getBoard } from "@/lib/boards";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Board" };

export default async function BoardPage({ params }: PageProps<"/boards/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const board = getBoard(db, user.id, id);
  if (!board) notFound();

  return (
    <div className="board-page">
      <TopBar userName={user.name} />
      <main className="board">
        <BoardHeader id={board.id} name={board.name} />
        {board.lists.length === 0 && (
          <p className="empty">
            This board has no lists yet. Add your first one below.
          </p>
        )}
        <BoardLists
          boardId={board.id}
          lists={board.lists}
          labels={board.labels}
        />
      </main>
    </div>
  );
}
