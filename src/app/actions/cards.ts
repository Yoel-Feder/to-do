"use server";

import { requireUser } from "@/lib/auth";
import { maxCardTitle, maxDescription } from "@/lib/card-options";
import * as cards from "@/lib/cards";
import { db } from "@/lib/db";
import type { FormState } from "./boards";
import { saveChange } from "./save-change";

// Anyone can call these directly, so each one checks the user and its input.

const titleError = `Enter a title of up to ${maxCardTitle} characters.`;

export async function addCard(
  listId: string,
  form: FormData,
): Promise<FormState> {
  const user = await requireUser();
  const title = cards.parseCardTitle(form.get("title"));
  if (!title) return { error: titleError };
  return saveChange(
    () => cards.addCard(db, user.id, String(listId), title),
    "This list no longer exists.",
  );
}

export async function updateCard(
  id: string,
  form: FormData,
): Promise<FormState> {
  const user = await requireUser();
  const title = cards.parseCardTitle(form.get("title"));
  if (!title) return { error: titleError };
  const description = cards.parseDescription(form.get("description"));
  if (description === null) {
    return {
      error: `Enter a description of up to ${maxDescription.toLocaleString("en")} characters.`,
    };
  }
  const dueDate = cards.parseDueDate(form.get("dueDate"));
  if (dueDate === undefined) return { error: "Enter a real due date." };
  return saveChange(
    () =>
      cards.updateCard(db, user.id, String(id), {
        title,
        description,
        dueDate,
      }),
    "This card no longer exists.",
  );
}

export async function deleteCard(id: string): Promise<FormState> {
  const user = await requireUser();
  return saveChange(
    () => cards.deleteCard(db, user.id, String(id)),
    "This card no longer exists.",
  );
}

/** Puts the card above the card `beforeId`, or at the bottom of the list. */
export async function moveCard(
  id: string,
  listId: string,
  beforeId: string | null,
): Promise<FormState> {
  const user = await requireUser();
  return saveChange(
    () =>
      cards.moveCard(
        db,
        user.id,
        String(id),
        String(listId),
        beforeId === null ? null : String(beforeId),
      ),
    "This card or list no longer exists.",
  );
}
