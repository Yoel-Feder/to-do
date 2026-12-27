"use client";

import type { Card } from "@/lib/cards";
import { Icon } from "./icon";
import { useToday } from "./use-today";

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
      <span className="title">{title}</span>
      {(dueDate || description || checklist.length > 0) && (
        <span className="summary">
          {dueDate && (
            <span className={isOverdue ? "overdue" : undefined}>
              <Icon name="calendar" />
              {isOverdue ? (
                "Overdue "
              ) : (
                <span className="hidden">Due </span>
              )}
              {formatDay(dueDate)}
            </span>
          )}
          {description && (
            <span title="Has a description">
              <Icon name="text" />
              <span className="hidden">Has a description</span>
            </span>
          )}
          {checklist.length > 0 && (
            <span title="Checklist">
              <Icon name="check" />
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

export function formatDay(day: string) {
  return dayFormat.format(new Date(`${day}T00:00:00Z`));
}
