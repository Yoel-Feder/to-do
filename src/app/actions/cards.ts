"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import * as cards from "@/lib/cards";
import { db } from "@/lib/db";
import type { FormState } from "./boards";

// Anyone can call these directly, so each one checks the user and its input.

const titleError = `Enter a title of up to ${cards.maxCardTitle} characters.`;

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

export async function renameCard(
  id: string,
  form: FormData,
): Promise<FormState> {
  const user = await requireUser();
  const title = cards.parseCardTitle(form.get("title"));
  if (!title) return { error: titleError };
  const boardId = cards.renameCard(db, user.id, String(id), title);
  if (!boardId) return { error: "This card no longer exists." };
  revalidatePath(`/boards/${boardId}`);
  return {};
}

/** Puts the card above the card `beforeId`, or at the bottom of the list. */
export async function moveCard(
  id: string,
  listId: string,
  beforeId: string | null,
): Promise<FormState> {
  const user = await requireUser();
  const boardId = cards.moveCard(
    db,
    user.id,
    String(id),
    String(listId),
    beforeId === null ? null : String(beforeId),
  );
  if (!boardId) return { error: "This card or list no longer exists." };
  revalidatePath(`/boards/${boardId}`);
  return {};
}
