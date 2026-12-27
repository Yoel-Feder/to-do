"use client";

import { useEffect, useRef, useState } from "react";
import { updateCard } from "@/app/actions/cards";
import { maxCardTitle, maxDescription } from "@/lib/card-options";
import type { Card } from "@/lib/cards";
import type { Label } from "@/lib/labels";
import { CardChecklist } from "./card-checklist";
import { CardLabels } from "./card-labels";
import { DeleteCard } from "./delete-card";
import { SaveForm } from "./save-form";

/** The window with everything about a card. It is open for as long as it is shown. */
export function CardDialog({
  card,
  boardLabels,
  onClose,
  onDeleted,
}: {
  card: Card;
  boardLabels: Label[];
  onClose: () => void;
  onDeleted: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    if (dialog.current?.open) return;
    dialog.current?.showModal();
    // Not a text box, which would bring up the keyboard on a phone.
    dialog.current?.focus();
  }, []);

  // Closing the dialog itself also puts the keyboard back on the card.
  const close = () => dialog.current?.close();
  const closeUnlessChanged = (saved?: HTMLFormElement) => {
    if (dialog.current && hasUnsavedText(dialog.current, saved)) {
      setAsking(true);
    } else {
      close();
    }
  };

  return (
    <dialog
      ref={dialog}
      className="card-dialog"
      aria-labelledby="card-dialog-title"
      tabIndex={-1}
      onClose={onClose}
      onCancel={(event) => {
        event.preventDefault();
        closeUnlessChanged();
      }}
      // Browsers let a second Esc skip onCancel, so catch the key as well.
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        closeUnlessChanged();
      }}
    >
      <header className="bar">
        <h2 id="card-dialog-title">{card.title}</h2>
        <button
          type="button"
          className="quiet"
          onClick={() => closeUnlessChanged()}
        >
          Close
        </button>
      </header>
      {asking && (
        <div
          role="alertdialog"
          aria-labelledby="unsaved-title"
          className="notice"
        >
          <p id="unsaved-title">You have changes that aren’t saved.</p>
          <div className="actions">
            <button type="button" autoFocus onClick={() => setAsking(false)}>
              Keep editing
            </button>
            <button type="button" className="quiet" onClick={close}>
              Discard changes
            </button>
          </div>
        </div>
      )}
      <SaveForm
        save={(form) => updateCard(card.id, form)}
        onSaved={closeUnlessChanged}
      >
        {(saving) => (
          <>
            <label>
              Title
              <input
                name="title"
                defaultValue={card.title}
                maxLength={maxCardTitle}
                autoComplete="off"
                required
              />
            </label>
            <label>
              Description
              <textarea
                name="description"
                defaultValue={card.description}
                maxLength={maxDescription}
                rows={5}
              />
            </label>
            <label>
              Due date
              <input
                type="date"
                name="dueDate"
                defaultValue={card.dueDate ?? ""}
                max="9999-12-31"
              />
            </label>
            <button type="submit" disabled={saving}>
              Save
            </button>
          </>
        )}
      </SaveForm>
      <CardLabels card={card} boardLabels={boardLabels} />
      <CardChecklist card={card} />
      <DeleteCard
        id={card.id}
        onDeleted={() => {
          // Nothing behind the window can get the keyboard while it is open.
          close();
          onDeleted();
        }}
      />
    </dialog>
  );
}

/** Ignores the form that has just been saved, if any. */
function hasUnsavedText(dialog: HTMLElement, saved?: HTMLFormElement) {
  const fields = dialog.querySelectorAll<
    HTMLInputElement | HTMLTextAreaElement
  >("input:not([type=checkbox], [type=radio]), textarea");
  const colors = dialog.querySelectorAll<HTMLInputElement>("[type=radio]");
  return (
    [...fields].some(
      (field) => field.form !== saved && field.value !== field.defaultValue,
    ) ||
    [...colors].some((color) => color.checked !== color.defaultChecked)
  );
}
