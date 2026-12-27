"use client";

import { useEffect, useRef, useState } from "react";
import { addList } from "@/app/actions/lists";
import { maxListName } from "@/lib/card-options";
import { Icon } from "./icon";
import { SaveForm } from "./save-form";

/** The last column of a board. The form stays open, to add several lists. */
export function AddList({
  boardId,
  listCount,
}: {
  boardId: string;
  listCount: number;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [view, setView] = useState<"start" | "open" | "closed">("start");
  const close = () => setView("closed");

  // Every new list pushes the form to the right, maybe out of sight.
  useEffect(() => {
    input.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [listCount]);

  if (view !== "open") {
    return (
      <button
        type="button"
        className="add"
        // Closing the form puts the keyboard back here, but loading the page doesn't.
        autoFocus={view === "closed"}
        onClick={() => setView("open")}
      >
        <Icon name="plus" /> Add a list
      </button>
    );
  }
  return (
    <SaveForm
      className="card-form"
      save={(form) => addList(boardId, form)}
      onSaved={(form) => {
        form.reset();
        input.current?.focus();
      }}
      onEscape={close}
    >
      {(saving) => (
        <>
          <input
            ref={input}
            name="name"
            aria-label="List name"
            placeholder="List name"
            maxLength={maxListName}
            autoComplete="off"
            autoFocus
            required
          />
          <div className="actions">
            <button type="submit" disabled={saving}>
              Add
            </button>
            <button type="button" className="quiet" onClick={close}>
              Cancel
            </button>
          </div>
        </>
      )}
    </SaveForm>
  );
}
