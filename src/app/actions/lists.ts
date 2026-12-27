"use server";

import { requireUser } from "@/lib/auth";
import { maxListName } from "@/lib/card-options";
import { db } from "@/lib/db";
import * as lists from "@/lib/lists";
import type { FormState } from "./boards";
import { saveChange } from "./save-change";

// Anyone can call these directly, so each one checks the user and its input.

const nameError = `Enter a list name of up to ${maxListName} characters.`;
const goneError = "This list no longer exists.";

export async function addList(
  boardId: string,
  form: FormData,
): Promise<FormState> {
  const user = await requireUser();
  const name = lists.parseListName(form.get("name"));
  if (!name) return { error: nameError };
  return saveChange(
    () => lists.addList(db, user.id, String(boardId), name),
    "This board no longer exists.",
  );
}

export async function renameList(
  id: string,
  form: FormData,
): Promise<FormState> {
  const user = await requireUser();
  const name = lists.parseListName(form.get("name"));
  if (!name) return { error: nameError };
  return saveChange(
    () => lists.renameList(db, user.id, String(id), name),
    goneError,
  );
}

export async function deleteList(id: string): Promise<FormState> {
  const user = await requireUser();
  return saveChange(
    () => lists.deleteList(db, user.id, String(id)),
    goneError,
  );
}
