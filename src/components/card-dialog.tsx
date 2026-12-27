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
import { CardTabs, type CardTab } from "./card-tabs";
import { DeleteCard } from "./delete-card";
import { Icon } from "./icon";
import { SaveForm } from "./save-form";
import { findUnsaved } from "./unsaved";
import { useFollowed } from "./use-followed";

/** The window with everything about a card. It is open for as long as it is shown. */
export function CardDialog({
  card,
  userId,
  role,
  listName,
  boardLabels,
  members,
  lost,
  startTab,
  onClose,
  onDeleted,
}: {
  card: Card;
  userId: string;
  role: Role;
  listName: string;
  boardLabels: Label[];
  members: Member[];
  /** Why nothing can be saved any more, if someone else saw to that. */
  lost?: string;
  startTab: CardTab;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  // The title, due date and Save button are outside the form, but belong to it.
  const formId = useId();
  const title = useFollowed<HTMLTextAreaElement>(card.title);
  const description = useFollowed<HTMLTextAreaElement>(card.description);
  const dueDate = useFollowed<HTMLInputElement>(card.dueDate ?? "");
  const [tab, setTab] = useState(startTab);
  /** The question to ask before closing, if any. */
  const [asking, setAsking] = useState<string>();

  useEffect(() => {
    if (dialog.current?.open) return;
    dialog.current?.showModal();
    // Not a text box, which would bring up the keyboard on a phone.
    dialog.current?.focus();
  }, []);

  // Closing the dialog itself also puts the keyboard back on the card.
  const close = () => dialog.current?.close();
  const closeUnlessChanged = (saved?: HTMLFormElement) => {
    const unsaved = dialog.current ? findUnsaved(dialog.current, saved) : [];
    const comments = unsaved.filter((field) => field.closest(".comments"));
    if (unsaved.length === 0) {
      close();
    } else if (comments.length === 0) {
      setAsking("You have changes that aren’t saved.");
      setTab("details");
    } else if (comments.length === unsaved.length) {
      setAsking("You have a comment that isn’t posted.");
      setTab("comments");
    } else {
      setAsking(
        "You have changes that aren’t saved, and a comment that isn’t posted.",
      );
    }
  };

  return (
    <dialog
      ref={dialog}
      className="card-dialog"
      aria-label={card.title}
      tabIndex={-1}
      onClose={onClose}
      onSubmitCapture={(event) => {
        if (!lost) return;
        event.preventDefault();
        event.stopPropagation();
      }}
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
            ref={title}
            form={formId}
            name="title"
            aria-label="Title"
            defaultValue={card.title}
            maxLength={maxCardTitle}
            rows={1}
            autoComplete="off"
            // Its Save button is on the other tab.
            readOnly={tab !== "details"}
            required
            // A title is one line of text, however many lines it takes to show.
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
              event.preventDefault();
              if (tab === "details") event.currentTarget.form?.requestSubmit();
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
      {lost && (
        <div role="alert" className="notice">
          <p>{lost} Copy anything you want to keep before you close it.</p>
          <div className="actions">
            <button type="button" className="quiet" onClick={close}>
              Close card
            </button>
          </div>
        </div>
      )}
      {asking && (
        <div
          role="alertdialog"
          aria-labelledby="unsaved-title"
          className="notice"
        >
          <p id="unsaved-title">{asking}</p>
          <div className="actions">
            <button type="button" autoFocus onClick={() => setAsking(undefined)}>
              Keep editing
            </button>
            <button type="button" className="quiet" onClick={close}>
              Discard changes
            </button>
          </div>
        </div>
      )}
      <CardTabs
        shown={tab}
        onShow={setTab}
        commentCount={card.comments.length}
        details={
          <>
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
                        ref={description}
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
              </div>
              <div className="card-side">
                <label>
                  Due date
                  <input
                    ref={dueDate}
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
            {!lost && (
              <footer className="dialog-footer">
                <button type="submit" form={formId}>
                  Save
                </button>
              </footer>
            )}
          </>
        }
        comments={<CardComments card={card} userId={userId} role={role} />}
      />
    </dialog>
  );
}
