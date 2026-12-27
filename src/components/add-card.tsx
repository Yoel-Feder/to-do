"use client";

import { useActionState, useRef, useState } from "react";
import { addCard } from "@/app/actions/cards";

type RefusedCard = { error?: string; title?: string };

export function AddCard({
  listId,
  listName,
}: {
  listId: string;
  listName: string;
}) {
  const [view, setView] = useState<"start" | "open" | "closed">("start");

  if (view === "open") {
    return <CardForm listId={listId} onClose={() => setView("closed")} />;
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

function CardForm({
  listId,
  onClose,
}: {
  listId: string;
  onClose: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [state, add, adding] = useActionState(
    async (_previous: RefusedCard, form: FormData): Promise<RefusedCard> => {
      const { error } = await addCard(listId, form);
      input.current?.focus();
      // The form empties itself afterwards, so hand a refused title back.
      return error ? { error, title: String(form.get("title")) } : {};
    },
    {},
  );

  return (
    <form
      action={add}
      className="add-card"
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
    >
      <input
        ref={input}
        name="title"
        aria-label="Card title"
        placeholder="Card title"
        defaultValue={state.title}
        autoComplete="off"
        autoFocus
        required
      />
      {state.error && (
        <p role="alert" className="error">
          {state.error}
        </p>
      )}
      <div className="actions">
        <button type="submit" disabled={adding}>
          Add
        </button>
        <button type="button" className="quiet" onClick={onClose}>
          Cancel
        </button>
      </div>
    </form>
  );
}
