"use client";

import { useEffect, useId, useRef, useState } from "react";
import { updateCard } from "@/app/actions/cards";
import { maxCardTitle, maxDescription } from "@/lib/card-options";
import type { Card } from "@/lib/cards";
import type { Label } from "@/lib/labels";
import type { Member } from "@/lib/members";
import type { Role } from "@/lib/roles";
import { CardChecklist } from "./card-checklist";
import { CardComments } from "./card-comments";
import { CardLabels } from "./card-labels";
import { CardMembers } from "./card-members";
import { DeleteCard } from "./delete-card";
import { Icon } from "./icon";
import { SaveForm } from "./save-form";

/** The window with everything about a card. It is open for as long as it is shown. */
export function CardDialog({
  card,
  userId,
  role,
  listName,
  boardLabels,
  members,
  onClose,
  onDeleted,
}: {
  card: Card;
  userId: string;
  role: Role;
  listName: string;
  boardLabels: Label[];
  members: Member[];
  onClose: () => void;
  onDeleted: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  // The title, due date and Save button are outside the form, but belong to it.
  const formId = useId();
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
      aria-label={card.title}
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
      <header className="dialog-header">
        <div className="card-title">
          <textarea
            form={formId}
            name="title"
            aria-label="Title"
            defaultValue={card.title}
            maxLength={maxCardTitle}
            rows={1}
            autoComplete="off"
            required
            // A title is one line of text, however many lines it takes to show.
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }}
            onInput={(event) => {
              const field = event.currentTarget;
              if (/[\r\n]/.test(field.value)) {
                field.value = field.value.replace(/[\r\n]+/g, " ");
              }
            }}
          />
          <p className="muted">List: {listName}</p>
        </div>
        <button
          type="button"
          className="icon-button"
          aria-label="Close"
          onClick={() => closeUnlessChanged()}
        >
          <Icon name="close" />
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
      <div className="card-columns">
        <div className="card-main">
          <SaveForm
            id={formId}
            save={(form) => updateCard(card.id, form)}
            onSaved={closeUnlessChanged}
          >
            {() => (
              <label>
                Description
                <textarea
                  name="description"
                  placeholder="Add more detail"
                  defaultValue={card.description}
                  maxLength={maxDescription}
                  rows={4}
                />
              </label>
            )}
          </SaveForm>
          <CardChecklist card={card} />
          <CardComments card={card} userId={userId} role={role} />
        </div>
        <div className="card-side">
          <label>
            Due date
            <input
              form={formId}
              type="date"
              name="dueDate"
              defaultValue={card.dueDate ?? ""}
              max="9999-12-31"
            />
          </label>
          <CardMembers card={card} userId={userId} members={members} />
          <CardLabels card={card} boardLabels={boardLabels} />
          <DeleteCard
            id={card.id}
            onDeleted={() => {
              // Nothing behind the window can get the keyboard while it is open.
              close();
              onDeleted();
            }}
          />
        </div>
      </div>
      <footer className="dialog-footer">
        <button type="submit" form={formId}>
          Save
        </button>
      </footer>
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
