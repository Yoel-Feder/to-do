import { revalidatePath } from "next/cache";
import { Refused } from "@/lib/access";
import type { FormState } from "./boards";

/**
 * Makes a change that returns the id of the board it was on, and shows it.
 * `goneError` is for when it returns null.
 */
export function saveChange(
  change: () => string | null,
  goneError: string,
): FormState {
  try {
    const boardId = change();
    if (!boardId) return { error: goneError };
    revalidatePath(`/boards/${boardId}`);
    return {};
  } catch (error) {
    if (error instanceof Refused) return { error: error.message };
    throw error;
  }
}
