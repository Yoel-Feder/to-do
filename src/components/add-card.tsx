"use client";

import { useState } from "react";
import { addCard } from "@/app/actions/cards";
import { Icon } from "./icon";
import { CardForm } from "./card-form";

export function AddCard({
  listId,
  listName,
  onEditing,
}: {
  listId: string;
  listName: string;
  onEditing: (isEditing: boolean) => void;
}) {
  const [view, setView] = useState<"start" | "open" | "closed">("start");

  if (view === "open") {
    return (
      <CardForm
        save={(form) => addCard(listId, form)}
        onClose={() => {
          setView("closed");
          onEditing(false);
        }}
      />
    );
  }
  return (
    <button
      type="button"
      className="add"
      aria-label={`Add a card to ${listName}`}
      // Closing the form puts the keyboard back here, but loading the page doesn't.
      autoFocus={view === "closed"}
      onClick={() => {
        setView("open");
        onEditing(true);
      }}
    >
      <Icon name="plus" /> Add a card
    </button>
  );
}
