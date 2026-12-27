"use client";

import { useActionState, useRef, useState } from "react";
import {
  deleteBoard,
  renameBoard,
  type FormState,
} from "@/app/actions/boards";

export function BoardHeader({ id, name }: { id: string; name: string }) {
  const [editing, setEditing] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const [renameState, rename, renaming] = useActionState(
    async (_previous: FormState, form: FormData) => {
      const result = await renameBoard(id, form);
      if (!result.error) setEditing(false);
      return result;
    },
    {},
  );
  const [, remove, removing] = useActionState(() => deleteBoard(id), undefined);

  return (
    <header className="bar">
      {editing ? (
        <form action={rename} className="rename">
          <input
            name="name"
            aria-label="Board name"
            defaultValue={name}
            maxLength={100}
            autoComplete="off"
            autoFocus
            required
          />
          <button type="submit" disabled={renaming}>
            Save
          </button>
          <button
            type="button"
            className="quiet"
            onClick={() => setEditing(false)}
          >
            Cancel
          </button>
          {renameState.error && (
            <p role="alert" className="error">
              {renameState.error}
            </p>
          )}
        </form>
      ) : (
        <>
          <h1>{name}</h1>
          <div className="actions">
            <button
              type="button"
              className="quiet"
              onClick={() => setEditing(true)}
            >
              Rename
            </button>
            <button
              type="button"
              className="quiet"
              onClick={() => dialog.current?.showModal()}
            >
              Delete
            </button>
          </div>
        </>
      )}
      <dialog ref={dialog} aria-labelledby="delete-title">
        <form action={remove}>
          <h2 id="delete-title">Delete “{name}”?</h2>
          <p>The board, its lists and its cards will be gone for good.</p>
          <div className="actions">
            <button
              type="button"
              className="quiet"
              onClick={() => dialog.current?.close()}
            >
              Keep board
            </button>
            <button type="submit" className="danger" disabled={removing}>
              Delete board
            </button>
          </div>
        </form>
      </dialog>
    </header>
  );
}
