"use client";

import Link from "next/link";
import { boardColor } from "@/lib/board-color";
import type { BoardSummary } from "@/lib/boards";
import { roleNames } from "@/lib/roles";
import { useToday } from "./use-today";

/** A board on the "My boards" page, with what is in it. */
export function BoardTile({ board }: { board: BoardSummary }) {
  const today = useToday();
  const overdue = today
    ? board.dueDates.filter((day) => day < today).length
    : 0;

  return (
    <Link
      href={`/boards/${board.id}`}
      className="board-tile"
      data-board-color={boardColor(board.id)}
    >
      <span className="name">
        {board.name}
        {board.role !== "owner" && (
          <span className="muted">
            {roleNames[board.role]} · Shared by {board.ownerName}
          </span>
        )}
      </span>
      <span className="summary">
        <span>{count(board.lists, "list")}</span>
        <span>{count(board.cards, "card")}</span>
        {overdue > 0 && <span className="overdue">{overdue} overdue</span>}
      </span>
    </Link>
  );
}

function count(number: number, thing: string) {
  return `${number} ${thing}${number === 1 ? "" : "s"}`;
}
