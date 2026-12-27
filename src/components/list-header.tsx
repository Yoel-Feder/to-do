"use client";

import { useState, useTransition } from "react";
import { deleteList, renameList } from "@/app/actions/lists";
import type { List } from "@/lib/boards";
import { maxListName } from "@/lib/card-options";
import { Menu } from "./menu";
import { SaveForm } from "./save-form";
import { useFollowed } from "./use-followed";

/** A list's name, with the controls to rename or delete it, if allowed. */
export function ListHeader({
  list,
  canEdit,
  onEditing,
  onDeleted,
}: {
  list: List;
  canEdit: boolean;
  onEditing: (isEditing: boolean) => void;
  onDeleted: () => void;
}) {
  const [view, setView] = useState<"start" | "editing" | "deleting" | "closed">(
    "start",
  );
  const [error, setError] = useState<string>();
  const [deleting, startDeleting] = useTransition();
  const name = useFollowed<HTMLInputElement>(list.name);
  const close = () => {
    setView("closed");
    onEditing(false);
  };

  if (view === "editing") {
    return (
      <SaveForm
        className="card-form"
        save={(form) => renameList(list.id, form)}
        onSaved={close}
        onEscape={close}
      >
        {(saving) => (
          <>
            <input
              ref={name}
              name="name"
              aria-label="List name"
              defaultValue={list.name}
              maxLength={maxListName}
              autoComplete="off"
              autoFocus
              required
            />
            <div className="actions">
              <button type="submit" disabled={saving}>
                Save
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
  if (view === "deleting") {
    const count = list.cards.length;
    return (
      <div className="notice">
        <h2>Delete “{list.name}”?</h2>
        <p>
          {count === 0
            ? "It has no cards."
            : `Its ${count === 1 ? "card" : `${count} cards`} will be gone for good.`}
        </p>
        <div className="actions">
          <button type="button" className="quiet" autoFocus onClick={close}>
            Keep list
          </button>
          <button
            type="button"
            className="danger"
            disabled={deleting}
            onClick={() =>
              startDeleting(async () => {
                const result = await deleteList(list.id);
                if (result.error) setError(result.error);
                else onDeleted();
              })
            }
          >
            Delete list
          </button>
        </div>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
      </div>
    );
  }
  return (
    <div className="list-header">
      <h2>{list.name}</h2>
      <span className="count">
        {list.cards.length}
        <span className="hidden">
          {list.cards.length === 1 ? " card" : " cards"}
        </span>
      </span>
      {canEdit && (
        <Menu label={`Menu for ${list.name}`} autoFocus={view === "closed"}>
          <button
            type="button"
            onClick={() => {
              setView("editing");
              onEditing(true);
            }}
          >
            Rename list
          </button>
          <button
            type="button"
            className="risky"
            onClick={() => {
              setError(undefined);
              setView("deleting");
            }}
          >
            Delete list
          </button>
        </Menu>
      )}
    </div>
  );
}
