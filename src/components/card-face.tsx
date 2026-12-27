"use client";

import type { Assignee } from "@/lib/assignees";
import type { Card } from "@/lib/cards";
import { Avatar } from "./avatar";
import { Icon } from "./icon";
import { useToday } from "./use-today";

/** How many people a card shows before it only counts the rest. */
const maxAvatars = 3;

/** What a card shows on the board: its title, and a summary of its details. */
export function CardFace({ card, userId }: { card: Card; userId: string }) {
  const { title, description, dueDate, labels, checklist, assignees, comments } =
    card;
  const today = useToday();
  const isOverdue = !!dueDate && !!today && dueDate <= today;
  const hasSummary =
    dueDate ||
    description ||
    checklist.length > 0 ||
    assignees.length > 0 ||
    comments.length > 0;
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
      {hasSummary && (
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
          {comments.length > 0 && (
            <span title="Comments">
              <Icon name="comment" />
              {comments.length}
              <span className="hidden">
                {comments.length === 1 ? " comment" : " comments"}
              </span>
            </span>
          )}
          {assignees.length > 0 && (
            <Assignees people={assignees} userId={userId} />
          )}
        </span>
      )}
    </>
  );
}

/** The user comes first and stands out, so they can find their own cards. */
function Assignees({ people, userId }: { people: Assignee[]; userId: string }) {
  const isYou = ({ id }: Assignee) => id === userId;
  const ordered = [
    ...people.filter(isYou),
    ...people.filter((person) => !isYou(person)),
  ];
  const names = (some: Assignee[]) =>
    some.map((person) => (isYou(person) ? "you" : person.name)).join(", ");
  const rest = ordered.slice(maxAvatars);

  return (
    <span className="assignees">
      <span className="hidden">Assigned to {names(ordered)}</span>
      {ordered.slice(0, maxAvatars).map((person) =>
        isYou(person) ? (
          <span
            key={person.id}
            className="you-tag"
            title={person.name}
            aria-hidden="true"
          >
            You
          </span>
        ) : (
          <Avatar key={person.id} name={person.name} />
        ),
      )}
      {rest.length > 0 && (
        <span title={names(rest)} aria-hidden="true">
          +{rest.length}
        </span>
      )}
    </span>
  );
}

const dayFormat = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeZone: "UTC",
});

export function formatDay(day: string) {
  return dayFormat.format(new Date(`${day}T00:00:00Z`));
}
