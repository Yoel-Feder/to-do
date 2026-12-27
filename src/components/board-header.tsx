"use client";

import { useActionState, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  deleteBoard,
  renameBoard,
  type FormState,
} from "@/app/actions/boards";
import { boardColor } from "@/lib/board-color";
import { Menu } from "./menu";
import { useFollowed } from "./use-followed";

/** The board's name. Only its owner can rename or delete it. */
export function BoardHeader({
  id,
  name,
  isOwner,
  children,
}: {
  id: string;
  name: string;
  isOwner: boolean;
  /** Buttons that go before the menu. */
  children: ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const field = useFollowed<HTMLInputElement>(name);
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
            ref={field}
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
          <div className="board-actions">
            {children}
            {isOwner && (
              <Menu label="Board menu">
                <button type="button" onClick={() => setEditing(true)}>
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
            )}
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
