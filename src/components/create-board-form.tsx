"use client";

import { useActionState } from "react";
import { createBoard } from "@/app/actions/boards";
import { templates } from "@/lib/templates";

export function CreateBoardForm() {
  const [state, action, pending] = useActionState(createBoard, {});

  return (
    <form action={action}>
      <label>
        Name
        <input
          name="name"
          maxLength={100}
          autoComplete="off"
          required
        />
      </label>
      <fieldset>
        <legend>Start with</legend>
        <div className="templates">
          {templates.map((template, index) => (
            <label key={template.id} className="template">
              <input
                type="radio"
                name="template"
                value={template.id}
                defaultChecked={index === 0}
              />
              <span>
                {template.name}
                <span className="muted">
                  {template.lists.join(", ") || "No lists"}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {state.error && (
        <p role="alert" className="error">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending}>
        {pending ? "Creating…" : "Create board"}
      </button>
    </form>
  );
}
