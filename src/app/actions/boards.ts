"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import * as boards from "@/lib/boards";
import { db } from "@/lib/db";
import { live } from "@/lib/live";
import { findTemplate } from "@/lib/templates";
import { saveChange } from "./save-change";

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
  return saveChange(
    () => (boards.renameBoard(db, user.id, String(id), name) ? id : null),
    "This board no longer exists.",
  );
}

/** Shows the board again, for when someone else changed it. */
export async function refreshBoard(id: string) {
  await requireUser();
  revalidatePath(`/boards/${String(id)}`);
}

export async function deleteBoard(id: string) {
  const user = await requireUser();
  if (boards.deleteBoard(db, user.id, String(id))) {
    live.boards.changed(String(id));
  }
  redirect("/");
}
