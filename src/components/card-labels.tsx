"use client";

import { useRef, useState, useTransition } from "react";
import {
  createLabel,
  deleteLabel,
  setCardLabel,
  updateLabel,
} from "@/app/actions/labels";
import type { FormState } from "@/app/actions/boards";
import { labelColors, maxLabelName } from "@/lib/card-options";
import type { Card } from "@/lib/cards";
import type { Label } from "@/lib/labels";
import { Icon } from "./icon";
import { SaveCheckbox } from "./save-checkbox";
import { SaveForm } from "./save-form";

/** Puts the board's labels on the card, and manages the labels themselves. */
export function CardLabels({
  card,
  boardLabels,
}: {
  card: Card;
  boardLabels: Label[];
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [view, setView] = useState<"start" | "adding" | "closed">("start");
  const close = () => setView("closed");

  return (
    <section aria-labelledby="labels-title">
      <h3 id="labels-title" ref={heading} tabIndex={-1}>
        Labels
      </h3>
      {boardLabels.length > 0 && (
        <ul className="rows">
          {boardLabels.map((label) => (
            <LabelRow
              key={label.id}
              label={label}
              cardId={card.id}
              isOn={card.labels.some(({ id }) => id === label.id)}
              onDeleted={() => heading.current?.focus()}
            />
          ))}
        </ul>
      )}
      {view === "adding" ? (
        <LabelForm
          submitLabel="Add label"
          save={(form) => createLabel(card.id, form)}
          onClose={close}
        />
      ) : (
        <button
          type="button"
          className="add"
          // Closing the form puts the keyboard back here, but opening the card doesn't.
          autoFocus={view === "closed"}
          onClick={() => setView("adding")}
        >
          <Icon name="plus" /> New label
        </button>
      )}
    </section>
  );
}

function LabelRow({
  label,
  cardId,
  isOn,
  onDeleted,
}: {
  label: Label;
  cardId: string;
  isOn: boolean;
  onDeleted: () => void;
}) {
  const [view, setView] = useState<"start" | "editing" | "deleting" | "closed">(
    "start",
  );
  const [error, setError] = useState<string>();
  const [deleting, startDeleting] = useTransition();
  const close = () => setView("closed");

  if (view === "editing") {
    return (
      <li>
        <LabelForm
          label={label}
          submitLabel="Save label"
          save={(form) => updateLabel(label.id, form)}
          onClose={close}
          onDelete={() => setView("deleting")}
        />
      </li>
    );
  }
  if (view === "deleting") {
    return (
      <li className="notice">
        <p>Delete “{label.name}”? It comes off every card on this board.</p>
        <div className="actions">
          <button type="button" className="quiet" autoFocus onClick={close}>
            Keep label
          </button>
          <button
            type="button"
            className="danger"
            disabled={deleting}
            onClick={() =>
              startDeleting(async () => {
                const result = await deleteLabel(label.id);
                if (result.error) setError(result.error);
                else onDeleted();
              })
            }
          >
            Delete label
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
  return (
    <li className="row">
      <SaveCheckbox
        checked={isOn}
        save={(on) => setCardLabel(cardId, label.id, on)}
      >
        <span className="label" data-color={label.color}>
          {label.name}
        </span>
      </SaveCheckbox>
      <button
        type="button"
        className="icon-button"
        aria-label={`Edit label ${label.name}`}
        autoFocus={view === "closed"}
        onClick={() => setView("editing")}
      >
        <Icon name="pencil" />
      </button>
    </li>
  );
}

function LabelForm({
  label,
  submitLabel,
  save,
  onClose,
  onDelete,
}: {
  label?: Label;
  submitLabel: string;
  save: (form: FormData) => Promise<FormState>;
  onClose: () => void;
  onDelete?: () => void;
}) {
  return (
    <SaveForm
      className="label-form"
      save={save}
      onSaved={onClose}
      onEscape={onClose}
    >
      {(saving) => (
        <>
          <input
            name="name"
            aria-label="Label name"
            placeholder="Label name"
            defaultValue={label?.name}
            maxLength={maxLabelName}
            autoComplete="off"
            autoFocus
            required
          />
          <fieldset className="colors">
            <legend className="hidden">Color</legend>
            {labelColors.map((color) => (
              <label key={color} className="label" data-color={color}>
                <input
                  type="radio"
                  name="color"
                  value={color}
                  defaultChecked={color === (label?.color ?? labelColors[0])}
                />
                {color}
              </label>
            ))}
          </fieldset>
          <div className="actions">
            <button type="submit" disabled={saving}>
              {submitLabel}
            </button>
            <button type="button" className="quiet" onClick={onClose}>
              Cancel
            </button>
            {onDelete && (
              <button type="button" className="quiet" onClick={onDelete}>
                Delete
              </button>
            )}
          </div>
        </>
      )}
    </SaveForm>
  );
}
