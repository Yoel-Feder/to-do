"use client";

import {
  startTransition,
  useOptimistic,
  useState,
  type ReactNode,
} from "react";
import type { FormState } from "@/app/actions/boards";

/** A checkbox that saves as soon as it is ticked. */
export function SaveCheckbox({
  checked,
  save,
  children,
}: {
  checked: boolean;
  save: (checked: boolean) => Promise<FormState>;
  children: ReactNode;
}) {
  const [shown, show] = useOptimistic(checked);
  const [error, setError] = useState<string>();

  return (
    <div className="tick">
      <label>
        <input
          type="checkbox"
          checked={shown}
          onChange={(event) => {
            const next = event.target.checked;
            startTransition(async () => {
              show(next);
              const result = await save(next);
              startTransition(() => setError(result.error));
            });
          }}
        />
        {children}
      </label>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </div>
  );
}
