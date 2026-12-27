"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { maxListName } from "@/lib/card-options";
import { db } from "@/lib/db";
import * as lists from "@/lib/lists";
import type { FormState } from "./boards";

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
  const id = lists.addList(db, user.id, String(boardId), name);
  if (!id) return { error: "This board no longer exists." };
  revalidatePath(`/boards/${id}`);
  return {};
}

export async function renameList(
  id: string,
  form: FormData,
): Promise<FormState> {
  const user = await requireUser();
  const name = lists.parseListName(form.get("name"));
  if (!name) return { error: nameError };
  const boardId = lists.renameList(db, user.id, String(id), name);
  if (!boardId) return { error: goneError };
  revalidatePath(`/boards/${boardId}`);
  return {};
}

export async function deleteList(id: string): Promise<FormState> {
  const user = await requireUser();
  const boardId = lists.deleteList(db, user.id, String(id));
  if (!boardId) return { error: goneError };
  revalidatePath(`/boards/${boardId}`);
  return {};
}
