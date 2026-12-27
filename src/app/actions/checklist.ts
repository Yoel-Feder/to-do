"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { maxItemText } from "@/lib/card-options";
import * as checklist from "@/lib/checklist";
import { db } from "@/lib/db";
import type { FormState } from "./boards";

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
  const boardId = checklist.addItem(db, user.id, String(cardId), text);
  if (!boardId) return { error: "This card no longer exists." };
  revalidatePath(`/boards/${boardId}`);
  return {};
}

export async function editItem(id: string, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const text = checklist.parseItemText(form.get("text"));
  if (!text) return { error: textError };
  const boardId = checklist.editItem(db, user.id, String(id), text);
  if (!boardId) return { error: goneError };
  revalidatePath(`/boards/${boardId}`);
  return {};
}

export async function setItemDone(
  id: string,
  done: boolean,
): Promise<FormState> {
  const user = await requireUser();
  const boardId = checklist.setItemDone(db, user.id, String(id), done === true);
  if (!boardId) return { error: goneError };
  revalidatePath(`/boards/${boardId}`);
  return {};
}

export async function deleteItem(id: string): Promise<FormState> {
  const user = await requireUser();
  const boardId = checklist.deleteItem(db, user.id, String(id));
  if (!boardId) return { error: goneError };
  revalidatePath(`/boards/${boardId}`);
  return {};
}
