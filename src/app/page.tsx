import type { Metadata } from "next";
import Link from "next/link";
import { CreateBoardForm } from "@/components/create-board-form";
import { LogoutButton } from "@/components/logout-button";
import { requireUser } from "@/lib/auth";
import { listBoards } from "@/lib/boards";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "My boards · To-do" };

export default async function HomePage() {
  const user = await requireUser();
  const boards = listBoards(db, user.id);

  return (
    <main className="page">
      <header className="bar">
        <div>
          <h1>My boards</h1>
          <p className="muted">Logged in as {user.name}</p>
        </div>
        <LogoutButton />
      </header>
      {boards.length > 0 ? (
        <ul className="boards">
          {boards.map((board) => (
            <li key={board.id}>
              <Link href={`/boards/${board.id}`}>{board.name}</Link>
            </li>
          ))}
        </ul>
      ) : (
        <p>You have no boards yet. Create your first one below.</p>
      )}
      <CreateBoardForm />
    </main>
  );
}
