"use client";

import { useState, useTransition } from "react";
import { deleteCard } from "@/app/actions/cards";
import { Icon } from "./icon";

/** The button at the end of a card's window. It asks before deleting. */
export function DeleteCard({
  id,
  onDeleted,
}: {
  id: string;
  onDeleted: () => void;
}) {
  const [view, setView] = useState<"start" | "asking" | "closed">("start");
  const [error, setError] = useState<string>();
  const [deleting, startDeleting] = useTransition();

  if (view !== "asking") {
    return (
      <section aria-label="Delete card">
        <button
          type="button"
          className="add risky"
          // Keeping the card puts the keyboard back here, but opening it doesn't.
          autoFocus={view === "closed"}
          onClick={() => {
            setError(undefined);
            setView("asking");
          }}
        >
          <Icon name="trash" /> Delete card
        </button>
      </section>
    );
  }
  return (
    <section aria-label="Delete card">
      <p>
        Delete this card? Its description, checklist and comments
        will be gone for good.
      </p>
      <div className="actions">
        <button
          type="button"
          className="quiet"
          autoFocus
          onClick={() => setView("closed")}
        >
          Keep card
        </button>
        <button
          type="button"
          className="danger"
          disabled={deleting}
          onClick={() =>
            startDeleting(async () => {
              const result = await deleteCard(id);
              if (result.error) setError(result.error);
              else onDeleted();
            })
          }
        >
          Delete card
        </button>
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </section>
  );
}
