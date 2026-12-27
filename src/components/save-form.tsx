"use client";

import { useState, useTransition, type ReactNode } from "react";
import type { FormState } from "@/app/actions/boards";

/**
 * A form that keeps what was typed when saving is refused, and says why.
 * `children` gets whether it is saving now.
 */
export function SaveForm({
  id,
  className,
  save,
  onSaved,
  onEscape,
  children,
}: {
  id?: string;
  className?: string;
  save: (form: FormData) => Promise<FormState>;
  onSaved?: (form: HTMLFormElement) => void;
  /** Without this, Esc is left to whatever is around the form. */
  onEscape?: () => void;
  children: (saving: boolean) => ReactNode;
}) {
  const [error, setError] = useState<string>();
  const [saving, startSaving] = useTransition();

  return (
    <form
      id={id}
      className={className}
      onSubmit={(event) => {
        // Not a form action, because React empties the form after those.
        event.preventDefault();
        if (saving) return;
        const form = event.currentTarget;
        const data = new FormData(form);
        startSaving(async () => {
          const result = await save(data);
          setError(result.error);
          if (!result.error) onSaved?.(form);
        });
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !onEscape) return;
        event.preventDefault();
        event.stopPropagation();
        onEscape();
      }}
    >
      {children(saving)}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </form>
  );
}
