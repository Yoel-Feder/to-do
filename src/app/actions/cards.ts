"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import * as cards from "@/lib/cards";
import { db } from "@/lib/db";
import type { FormState } from "./boards";

// Anyone can call this directly, so it checks the user and its input.

export async function addCard(
  listId: string,
  form: FormData,
): Promise<FormState> {
  const user = await requireUser();
  const title = cards.parseCardTitle(form.get("title"));
  if (!title) {
    return { error: `Enter a title of up to ${cards.maxCardTitle} characters.` };
  }
  const boardId = cards.addCard(db, user.id, String(listId), title);
  if (!boardId) return { error: "This list no longer exists." };
  revalidatePath(`/boards/${boardId}`);
  return {};
}
