"use server";

import { requireUser } from "@/lib/auth";
import { maxComment } from "@/lib/card-options";
import * as comments from "@/lib/comments";
import { db } from "@/lib/db";
import type { FormState } from "./boards";
import { saveChange } from "./save-change";

// Anyone can call these directly, so each one checks the user and its input.

const textError = `Write a comment of up to ${maxComment} characters.`;
const goneError = "This comment no longer exists.";

export async function addComment(
  cardId: string,
  form: FormData,
): Promise<FormState> {
  const user = await requireUser();
  const text = comments.parseComment(form.get("text"));
  if (!text) return { error: textError };
  return saveChange(
    () => comments.addComment(db, user.id, String(cardId), text),
    "This card no longer exists.",
  );
}

export async function editComment(
  id: string,
  form: FormData,
): Promise<FormState> {
  const user = await requireUser();
  const text = comments.parseComment(form.get("text"));
  if (!text) return { error: textError };
  return saveChange(
    () => comments.editComment(db, user.id, String(id), text),
    goneError,
  );
}

export async function deleteComment(id: string): Promise<FormState> {
  const user = await requireUser();
  return saveChange(
    () => comments.deleteComment(db, user.id, String(id)),
    goneError,
  );
}
