"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import * as boards from "@/lib/boards";
import { db } from "@/lib/db";
import { findTemplate } from "@/lib/templates";

// Anyone can call these directly, so each one checks the user and its input.

const nameError = `Enter a name of up to ${boards.maxBoardName} characters.`;

export type FormState = { error?: string };

export async function createBoard(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const user = await requireUser();
  const name = boards.parseBoardName(form.get("name"));
  if (!name) return { error: nameError };
  const template = findTemplate(form.get("template"));
  if (!template) return { error: "Choose how to start the board." };

  const id = boards.createBoard(db, user.id, name, template.lists);
  redirect(`/boards/${id}`);
}

export async function renameBoard(
  id: string,
  form: FormData,
): Promise<FormState> {
  const user = await requireUser();
  const name = boards.parseBoardName(form.get("name"));
  if (!name) return { error: nameError };
  if (!boards.renameBoard(db, user.id, String(id), name)) {
    return { error: "This board no longer exists." };
  }
  revalidatePath(`/boards/${id}`);
  return {};
}

export async function deleteBoard(id: string) {
  const user = await requireUser();
  boards.deleteBoard(db, user.id, String(id));
  redirect("/");
}
