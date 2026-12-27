"use client";

import { useRef, useState, useTransition } from "react";
import {
  addItem,
  deleteItem,
  editItem,
  setItemDone,
} from "@/app/actions/checklist";
import { maxItemText } from "@/lib/card-options";
import type { Card } from "@/lib/cards";
import type { ChecklistItem } from "@/lib/checklist";
import { Icon } from "./icon";
import { SaveCheckbox } from "./save-checkbox";
import { SaveForm } from "./save-form";
import { useFollowed } from "./use-followed";
import { useKept } from "./use-kept";

export function CardChecklist({ card }: { card: Card }) {
  const input = useRef<HTMLInputElement>(null);
  const items = card.checklist;
  const [rows, keep] = useKept(items);
  const done = items.filter((item) => item.done).length;

  return (
    <section aria-labelledby="checklist-title">
      <h3 id="checklist-title">
        Checklist
        {items.length > 0 && (
          <span className="muted">
            {" "}
            {done} of {items.length} done
          </span>
        )}
      </h3>
      {items.length > 0 && (
        // The heading says the same in words.
        <div className="progress" aria-hidden="true">
          <div style={{ width: `${(done / items.length) * 100}%` }} />
        </div>
      )}
      {rows.length > 0 && (
        <ul className="rows">
          {rows.map((item) => (
            <ItemRow
              key={item.id}
              item={item}
              onEditing={(isEditing) => keep(item.id, isEditing)}
              onDeleted={() => input.current?.focus()}
            />
          ))}
        </ul>
      )}
      <SaveForm
        className="item-form"
        save={(form) => addItem(card.id, form)}
        onSaved={(form) => {
          form.reset();
          input.current?.focus();
        }}
      >
        {(saving) => (
          <>
            <input
              ref={input}
              name="text"
              aria-label="New checklist item"
              placeholder="Add an item"
              maxLength={maxItemText}
              autoComplete="off"
              required
            />
            <button type="submit" className="quiet" disabled={saving}>
              Add
            </button>
          </>
        )}
      </SaveForm>
    </section>
  );
}

function ItemRow({
  item,
  onEditing,
  onDeleted,
}: {
  item: ChecklistItem;
  onEditing: (isEditing: boolean) => void;
  onDeleted: () => void;
}) {
  const [view, setView] = useState<"start" | "editing" | "closed">("start");
  const [error, setError] = useState<string>();
  const [deleting, startDeleting] = useTransition();
  const field = useFollowed<HTMLInputElement>(item.text);
  const close = () => {
    setView("closed");
    onEditing(false);
  };

  if (view === "editing") {
    return (
      <li>
        <SaveForm
          className="item-form"
          save={(form) => editItem(item.id, form)}
          onSaved={close}
          onEscape={close}
        >
          {(saving) => (
            <>
              <input
                ref={field}
                name="text"
                aria-label="Checklist item"
                defaultValue={item.text}
                maxLength={maxItemText}
                autoComplete="off"
                autoFocus
                required
              />
              <button type="submit" disabled={saving}>
                Save
              </button>
              <button type="button" className="quiet" onClick={close}>
                Cancel
              </button>
            </>
          )}
        </SaveForm>
      </li>
    );
  }
  return (
    <li className="row">
      <SaveCheckbox
        checked={item.done}
        save={(done) => setItemDone(item.id, done)}
      >
        <span className={item.done ? "done" : undefined}>{item.text}</span>
      </SaveCheckbox>
      <div className="item-actions">
        <button
          type="button"
          className="icon-button"
          aria-label={`Edit ${item.text}`}
          autoFocus={view === "closed"}
          onClick={() => {
            setView("editing");
            onEditing(true);
          }}
        >
          <Icon name="pencil" />
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label={`Delete ${item.text}`}
          disabled={deleting}
          onClick={() =>
            startDeleting(async () => {
              const result = await deleteItem(item.id);
              if (result.error) setError(result.error);
              else onDeleted();
            })
          }
        >
          <Icon name="trash" />
        </button>
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </li>
  );
}
