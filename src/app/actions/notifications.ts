"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { live } from "@/lib/live";
import * as notifications from "@/lib/notifications";

/**
 * What the bell shows now. Only "My boards" is loaded again with it, to show
 * a new invitation there: on a board that could take away what is being typed.
 */
export async function loadBell(isOnMyBoards: boolean) {
  const user = await requireUser();
  if (isOnMyBoards === true) revalidatePath("/");
  return notifications.getBell(db, user.id);
}

/** Marks one notification as read, or all of them. */
export async function markRead(id: string | null) {
  const user = await requireUser();
  notifications.markRead(db, user.id, id === null ? null : String(id));
  live.boards.notified();
}
