"use client";

import { useActionState, useRef, useState } from "react";
import Link from "next/link";
import {
  deleteBoard,
  renameBoard,
  type FormState,
} from "@/app/actions/boards";
import { boardColor } from "@/lib/board-color";
import { Menu } from "./menu";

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
    <header className="board-header" data-board-color={boardColor(id)}>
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
          <div className="board-name">
            <Link href="/">My boards</Link>
            <h1>{name}</h1>
          </div>
          <Menu label="Board menu">
            <button
              type="button"
              onClick={() => setEditing(true)}
            >
              Rename board
            </button>
            <button
              type="button"
              className="risky"
              onClick={() => dialog.current?.showModal()}
            >
              Delete board
            </button>
          </Menu>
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
