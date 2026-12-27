"use client";

import { useActionState, useRef } from "react";
import type { FormState } from "@/app/actions/boards";

type RefusedCard = { error?: string; title?: string };

/** The title box, for both adding and editing a card. Esc or Cancel closes it. */
export function CardForm({
  title,
  submitLabel,
  save,
  onSaved,
  onClose,
}: {
  title?: string;
  submitLabel: string;
  save: (form: FormData) => Promise<FormState>;
  onSaved?: () => void;
  onClose: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [state, submit, saving] = useActionState(
    async (_previous: RefusedCard, form: FormData): Promise<RefusedCard> => {
      const { error } = await save(form);
      input.current?.focus();
      // The form resets itself afterwards, so hand a refused title back.
      if (error) return { error, title: String(form.get("title")) };
      onSaved?.();
      return {};
    },
    {},
  );

  return (
    <form
      action={submit}
      className="card-form"
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
    >
      <input
        ref={input}
        name="title"
        aria-label="Card title"
        placeholder="Card title"
        defaultValue={state.title ?? title}
        autoComplete="off"
        autoFocus
        required
      />
      {state.error && (
        <p role="alert" className="error">
          {state.error}
        </p>
      )}
      <div className="actions">
        <button type="submit" disabled={saving}>
          {submitLabel}
        </button>
        <button type="button" className="quiet" onClick={onClose}>
          Cancel
        </button>
      </div>
    </form>
  );
}
