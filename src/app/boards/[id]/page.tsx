import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BoardHeader } from "@/components/board-header";
import { BoardLists } from "@/components/board-lists";
import { requireUser } from "@/lib/auth";
import { getBoard } from "@/lib/boards";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Board · To-do" };

export default async function BoardPage({ params }: PageProps<"/boards/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const board = getBoard(db, user.id, id);
  if (!board) notFound();

  return (
    <main className="page wide">
      <Link href="/">← My boards</Link>
      <BoardHeader id={board.id} name={board.name} />
      {board.lists.length === 0 && (
        <p>This board has no lists yet. Add your first one below.</p>
      )}
      <BoardLists
        boardId={board.id}
        lists={board.lists}
        labels={board.labels}
      />
    </main>
  );
}
