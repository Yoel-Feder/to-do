"use client";

import { setAssigned } from "@/app/actions/assignees";
import type { Card } from "@/lib/cards";
import type { Member } from "@/lib/members";
import { Avatar } from "./avatar";
import { SaveCheckbox } from "./save-checkbox";

/** Assigns the board's members to the card. */
export function CardMembers({
  card,
  members,
}: {
  card: Card;
  members: Member[];
}) {
  return (
    <section aria-labelledby="card-members-title">
      <h3 id="card-members-title">Members</h3>
      <ul className="rows">
        {members.map(({ id, name }) => (
          <li key={id} className="row">
            <SaveCheckbox
              checked={card.assignees.some((person) => person.id === id)}
              save={(on) => setAssigned(card.id, id, on)}
            >
              <span className="assignee">
                <Avatar name={name} />
                <span>{name}</span>
              </span>
            </SaveCheckbox>
          </li>
        ))}
      </ul>
    </section>
  );
}
