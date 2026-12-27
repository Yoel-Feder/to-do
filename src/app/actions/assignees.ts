"use server";

import * as assignees from "@/lib/assignees";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import type { FormState } from "./boards";
import { saveChange } from "./save-change";

/** Anyone can call this directly, so it checks the user and its input. */
export async function setAssigned(
  cardId: string,
  memberId: string,
  on: boolean,
): Promise<FormState> {
  const user = await requireUser();
  return saveChange(
    () =>
      assignees.setAssigned(
        db,
        user.id,
        String(cardId),
        String(memberId),
        on === true,
      ),
    "This card no longer exists.",
  );
}
