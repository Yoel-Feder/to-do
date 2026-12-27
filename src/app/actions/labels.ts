"use server";

import { requireUser } from "@/lib/auth";
import { maxLabelName } from "@/lib/card-options";
import { db } from "@/lib/db";
import * as labels from "@/lib/labels";
import type { FormState } from "./boards";
import { saveChange } from "./save-change";

// Anyone can call these directly, so each one checks the user and its input.

const nameError = `Enter a label name of up to ${maxLabelName} characters.`;
const colorError = "Choose a color.";
const goneError = "This label no longer exists.";

/** Adds a label to the card's board, and puts it on the card. */
export async function createLabel(
  cardId: string,
  form: FormData,
): Promise<FormState> {
  const user = await requireUser();
  const name = labels.parseLabelName(form.get("name"));
  if (!name) return { error: nameError };
  const color = labels.parseLabelColor(form.get("color"));
  if (!color) return { error: colorError };
  return saveChange(
    () => labels.createLabel(db, user.id, String(cardId), name, color),
    "This card no longer exists.",
  );
}

export async function updateLabel(
  id: string,
  form: FormData,
): Promise<FormState> {
  const user = await requireUser();
  const name = labels.parseLabelName(form.get("name"));
  if (!name) return { error: nameError };
  const color = labels.parseLabelColor(form.get("color"));
  if (!color) return { error: colorError };
  return saveChange(
    () => labels.updateLabel(db, user.id, String(id), name, color),
    goneError,
  );
}

export async function deleteLabel(id: string): Promise<FormState> {
  const user = await requireUser();
  return saveChange(
    () => labels.deleteLabel(db, user.id, String(id)),
    goneError,
  );
}

export async function setCardLabel(
  cardId: string,
  labelId: string,
  on: boolean,
): Promise<FormState> {
  const user = await requireUser();
  return saveChange(
    () =>
      labels.setCardLabel(
        db,
        user.id,
        String(cardId),
        String(labelId),
        on === true,
      ),
    "This card or label no longer exists.",
  );
}
