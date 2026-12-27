import type { Metadata } from "next";
import { BoardTile } from "@/components/board-tile";
import { Invitations } from "@/components/invitations";
import { NewBoard } from "@/components/new-board";
import { TopBar } from "@/components/top-bar";
import { requireUser } from "@/lib/auth";
import { listBoards } from "@/lib/boards";
import { db } from "@/lib/db";
import { listInvitations } from "@/lib/members";

export const metadata: Metadata = { title: "My boards · Onward" };

export default async function HomePage() {
  const user = await requireUser();
  const boards = listBoards(db, user.id);

  return (
    <>
      <TopBar userName={user.name} />
      <main className="page">
        <h1>My boards</h1>
        <Invitations invitations={listInvitations(db, user.id)} />
        {boards.length === 0 && (
          <p>You have no boards yet. Create your first one to get going.</p>
        )}
        <ul className="boards">
          {boards.map((board) => (
            <li key={board.id}>
              <BoardTile board={board} />
            </li>
          ))}
          <li>
            <NewBoard />
          </li>
        </ul>
      </main>
    </>
  );
}
