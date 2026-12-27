"use server";

import { requireUser } from "@/lib/auth";
import { maxItemText } from "@/lib/card-options";
import * as checklist from "@/lib/checklist";
import { db } from "@/lib/db";
import type { FormState } from "./boards";
import { saveChange } from "./save-change";

// Anyone can call these directly, so each one checks the user and its input.

const textError = `Enter an item of up to ${maxItemText} characters.`;
const goneError = "This item no longer exists.";

export async function addItem(
  cardId: string,
  form: FormData,
): Promise<FormState> {
  const user = await requireUser();
  const text = checklist.parseItemText(form.get("text"));
  if (!text) return { error: textError };
  return saveChange(
    () => checklist.addItem(db, user.id, String(cardId), text),
    "This card no longer exists.",
  );
}

export async function editItem(id: string, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const text = checklist.parseItemText(form.get("text"));
  if (!text) return { error: textError };
  return saveChange(
    () => checklist.editItem(db, user.id, String(id), text),
    goneError,
  );
}

export async function setItemDone(
  id: string,
  done: boolean,
): Promise<FormState> {
  const user = await requireUser();
  return saveChange(
    () => checklist.setItemDone(db, user.id, String(id), done === true),
    goneError,
  );
}

export async function deleteItem(id: string): Promise<FormState> {
  const user = await requireUser();
  return saveChange(
    () => checklist.deleteItem(db, user.id, String(id)),
    goneError,
  );
}
