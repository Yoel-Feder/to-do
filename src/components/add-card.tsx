"use client";

import { useState } from "react";
import { addCard } from "@/app/actions/cards";
import { CardForm } from "./card-form";

export function AddCard({
  listId,
  listName,
}: {
  listId: string;
  listName: string;
}) {
  const [view, setView] = useState<"start" | "open" | "closed">("start");

  if (view === "open") {
    return (
      <CardForm
        submitLabel="Add"
        save={(form) => addCard(listId, form)}
        onClose={() => setView("closed")}
      />
    );
  }
  return (
    <button
      type="button"
      className="quiet"
      aria-label={`Add a card to ${listName}`}
      // Closing the form puts the keyboard back here, but loading the page doesn't.
      autoFocus={view === "closed"}
      onClick={() => setView("open")}
    >
      + Add a card
    </button>
  );
}
