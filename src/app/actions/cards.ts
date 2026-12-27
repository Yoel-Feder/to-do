"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { maxCardTitle, maxDescription } from "@/lib/card-options";
import * as cards from "@/lib/cards";
import { db } from "@/lib/db";
import type { FormState } from "./boards";

// Anyone can call these directly, so each one checks the user and its input.

const titleError = `Enter a title of up to ${maxCardTitle} characters.`;

export async function addCard(
  listId: string,
  form: FormData,
): Promise<FormState> {
  const user = await requireUser();
  const title = cards.parseCardTitle(form.get("title"));
  if (!title) return { error: titleError };
  const boardId = cards.addCard(db, user.id, String(listId), title);
  if (!boardId) return { error: "This list no longer exists." };
  revalidatePath(`/boards/${boardId}`);
  return {};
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
  const boardId = cards.updateCard(db, user.id, String(id), {
    title,
    description,
    dueDate,
  });
  if (!boardId) return { error: "This card no longer exists." };
  revalidatePath(`/boards/${boardId}`);
  return {};
}

export async function deleteCard(id: string): Promise<FormState> {
  const user = await requireUser();
  const boardId = cards.deleteCard(db, user.id, String(id));
  if (!boardId) return { error: "This card no longer exists." };
  revalidatePath(`/boards/${boardId}`);
  return {};
}

/** Moves the card to another list, where it keeps its place in the order. */
export async function moveCard(id: string, listId: string): Promise<FormState> {
  const user = await requireUser();
  const boardId = cards.moveCard(db, user.id, String(id), String(listId));
  if (!boardId) return { error: "This card or list no longer exists." };
  revalidatePath(`/boards/${boardId}`);
  return {};
}

/** Puts the card above the card `beforeId`, or at the bottom of its list. */
export async function reorderCard(
  id: string,
  beforeId: string | null,
): Promise<FormState> {
  const user = await requireUser();
  const boardId = cards.reorderCard(
    db,
    user.id,
    String(id),
    beforeId === null ? null : String(beforeId),
  );
  if (!boardId) return { error: "This card no longer exists." };
  revalidatePath(`/boards/${boardId}`);
  return {};
}
