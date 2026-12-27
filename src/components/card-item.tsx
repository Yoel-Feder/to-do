"use client";

import { useState } from "react";
import { renameCard } from "@/app/actions/cards";
import type { Card } from "@/lib/cards";
import { CardForm } from "./card-form";

/** A card on the board. Clicking it opens its title for editing. */
export function CardItem({ card }: { card: Card }) {
  const [view, setView] = useState<"start" | "editing" | "closed">("start");
  const close = () => setView("closed");

  if (view === "editing") {
    return (
      <li>
        <CardForm
          title={card.title}
          submitLabel="Save"
          save={(form) => renameCard(card.id, form)}
          onSaved={close}
          onClose={close}
        />
      </li>
    );
  }
  return (
    <li>
      <button
        type="button"
        className="card-title"
        title="Edit card"
        // Closing the form puts the keyboard back here, but loading the page doesn't.
        autoFocus={view === "closed"}
        onClick={() => setView("editing")}
      >
        {card.title}
        <span aria-hidden="true">✎</span>
      </button>
    </li>
  );
}
