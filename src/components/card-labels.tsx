"use client";

import { useLayoutEffect, useRef, useState, useTransition } from "react";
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
import { useFollowed } from "./use-followed";
import { useKept } from "./use-kept";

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
  const [labels, keep] = useKept(boardLabels);
  const close = () => setView("closed");

  return (
    <section aria-labelledby="labels-title">
      <h3 id="labels-title" ref={heading} tabIndex={-1}>
        Labels
      </h3>
      {labels.length > 0 && (
        <ul className="rows">
          {labels.map((label) => (
            <LabelRow
              key={label.id}
              label={label}
              cardId={card.id}
              isOn={card.labels.some(({ id }) => id === label.id)}
              onEditing={(isEditing) => keep(label.id, isEditing)}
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
  onEditing,
  onDeleted,
}: {
  label: Label;
  cardId: string;
  isOn: boolean;
  onEditing: (isEditing: boolean) => void;
  onDeleted: () => void;
}) {
  const [view, setView] = useState<"start" | "editing" | "deleting" | "closed">(
    "start",
  );
  const [error, setError] = useState<string>();
  const [deleting, startDeleting] = useTransition();
  const show = (next: "editing" | "deleting" | "closed") => {
    setView(next);
    onEditing(next === "editing");
  };
  const close = () => show("closed");

  if (view === "editing") {
    return (
      <li>
        <LabelForm
          label={label}
          submitLabel="Save label"
          save={(form) => updateLabel(label.id, form)}
          onClose={close}
          onDelete={() => show("deleting")}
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
        onClick={() => show("editing")}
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
  const name = useFollowed<HTMLInputElement>(label?.name ?? "");
  const colors = useRef<HTMLFieldSetElement>(null);
  const savedColor = label?.color ?? labelColors[0];
  const previousColor = useRef(savedColor);

  // Does for the color what useFollowed does for the name.
  useLayoutEffect(() => {
    const options =
      colors.current?.querySelectorAll<HTMLInputElement>("input") ?? [];
    const chosen = [...options].find((option) => option.checked);
    if (chosen?.value === previousColor.current) {
      for (const option of options) option.checked = option.value === savedColor;
    }
    previousColor.current = savedColor;
  }, [savedColor]);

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
            ref={name}
            name="name"
            aria-label="Label name"
            placeholder="Label name"
            defaultValue={label?.name}
            maxLength={maxLabelName}
            autoComplete="off"
            autoFocus
            required
          />
          <fieldset ref={colors} className="colors">
            <legend className="hidden">Color</legend>
            {labelColors.map((color) => (
              <label key={color} className="label" data-color={color}>
                <input
                  type="radio"
                  name="color"
                  value={color}
                  defaultChecked={color === savedColor}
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
