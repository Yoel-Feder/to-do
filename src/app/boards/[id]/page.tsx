import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddCard } from "@/components/add-card";
import { BoardHeader } from "@/components/board-header";
import { CardItem } from "@/components/card-item";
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
      {board.lists.length > 0 ? (
        <ul className="lists" aria-label="Lists" tabIndex={0}>
          {board.lists.map((list) => (
            <li key={list.id}>
              <h2>{list.name}</h2>
              {list.cards.length > 0 && (
                <ul className="cards" aria-label={`Cards in ${list.name}`}>
                  {list.cards.map((card) => (
                    <CardItem key={card.id} card={card} />
                  ))}
                </ul>
              )}
              <AddCard listId={list.id} listName={list.name} />
            </li>
          ))}
        </ul>
      ) : (
        <p>This board has no lists yet.</p>
      )}
    </main>
  );
}
