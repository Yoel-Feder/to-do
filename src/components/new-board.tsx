"use client";

import { useRef } from "react";
import { CreateBoardForm } from "./create-board-form";
import { Icon } from "./icon";

/** The last tile on "My boards". It opens a window to create a board. */
export function NewBoard() {
  const dialog = useRef<HTMLDialogElement>(null);

  return (
    <>
      <button
        type="button"
        className="new-board"
        onClick={() => {
          dialog.current?.showModal();
          dialog.current?.querySelector<HTMLInputElement>("[name=name]")?.focus();
        }}
      >
        <Icon name="plus" /> New board
      </button>
      <dialog
        ref={dialog}
        className="new-board-dialog"
        aria-labelledby="new-board-title"
      >
        <header className="dialog-header">
          <h2 id="new-board-title">New board</h2>
          <button
            type="button"
            className="icon-button"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
          >
            <Icon name="close" />
          </button>
        </header>
        <CreateBoardForm />
      </dialog>
    </>
  );
}
