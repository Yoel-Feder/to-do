"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { Card } from "@/lib/cards";
import { CardFace } from "./card-face";

/** A card on the board. Clicking it opens it; it can be dragged. */
export function CardItem({
  card,
  onOpen,
}: {
  card: Card;
  onOpen: (id: string) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: card.id });

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={isDragging ? "moving" : undefined}
    >
      <button
        {...attributes}
        {...listeners}
        ref={setActivatorNodeRef}
        type="button"
        className="card-face"
        onClick={() => onOpen(card.id)}
      >
        <CardFace card={card} />
      </button>
    </li>
  );
}
