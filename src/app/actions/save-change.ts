import { revalidatePath } from "next/cache";
import { Refused } from "@/lib/access";
import { live } from "@/lib/live";
import type { FormState } from "./boards";

/**
 * Makes a change that returns the id of the board it was on, and shows it
 * to everyone who has that board open.
 * `goneError` is for when it returns null.
 */
export function saveChange(
  change: () => string | null,
  goneError: string,
): FormState {
  try {
    const boardId = change();
    if (!boardId) return { error: goneError };
    live.boards.changed(boardId);
    revalidatePath(`/boards/${boardId}`);
    return {};
  } catch (error) {
    if (error instanceof Refused) return { error: error.message };
    throw error;
  }
}
