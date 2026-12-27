"use client";

import { useSyncExternalStore } from "react";
import type { Card } from "@/lib/cards";

/** What a card shows on the board: its title, and a summary of its details. */
export function CardFace({ card }: { card: Card }) {
  const { title, description, dueDate, labels, checklist } = card;
  const today = useToday();
  const isOverdue = !!dueDate && !!today && dueDate < today;
  const done = checklist.filter((item) => item.done).length;

  return (
    <>
      {labels.length > 0 && (
        <span className="labels">
          {labels.map((label) => (
            <span key={label.id} className="label" data-color={label.color}>
              {label.name}
            </span>
          ))}
        </span>
      )}
      <span>{title}</span>
      {(dueDate || description || checklist.length > 0) && (
        <span className="summary">
          {dueDate && (
            <span className={isOverdue ? "error" : undefined}>
              {isOverdue ? "Overdue" : "Due"} {formatDay(dueDate)}
            </span>
          )}
          {description && (
            <span title="Has a description">
              <span aria-hidden="true">≡</span>
              <span className="hidden">Has a description</span>
            </span>
          )}
          {checklist.length > 0 && (
            <span title="Checklist">
              <span aria-hidden="true">✓ </span>
              {done}/{checklist.length}
              <span className="hidden"> done</span>
            </span>
          )}
        </span>
      )}
    </>
  );
}

const dayFormat = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeZone: "UTC",
});

function formatDay(day: string) {
  return dayFormat.format(new Date(`${day}T00:00:00Z`));
}

/**
 * Today where the visitor is, like "2027-01-31". Null until the page has
 * loaded, as the server doesn't know their time zone.
 */
function useToday() {
  return useSyncExternalStore(
    () => () => {},
    () => {
      const now = new Date();
      return [now.getFullYear(), now.getMonth() + 1, now.getDate()]
        .map((part) => String(part).padStart(2, "0"))
        .join("-");
    },
    () => null,
  );
}
