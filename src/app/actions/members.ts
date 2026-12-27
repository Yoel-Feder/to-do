"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { live } from "@/lib/live";
import * as members from "@/lib/members";
import { parseMemberRole } from "@/lib/roles";
import type { FormState } from "./boards";
import { saveChange } from "./save-change";

// Anyone can call these directly, so each one checks the user and its input.

const roleError = "Choose editor or viewer.";
const invitationGone = "This invitation is no longer there.";
const memberGone = "This person is no longer on the board.";

export async function invite(
  boardId: string,
  form: FormData,
): Promise<FormState> {
  const user = await requireUser();
  const email = members.parseEmail(form.get("email"));
  if (!email) return { error: "Enter an email." };
  const role = parseMemberRole(form.get("role"));
  if (!role) return { error: roleError };
  return saveChange(
    () => members.invite(db, user.id, String(boardId), email, role),
    "This board no longer exists.",
  );
}

export async function cancelInvitation(
  boardId: string,
  invitedId: string,
): Promise<FormState> {
  const user = await requireUser();
  return saveChange(
    () =>
      members.cancelInvitation(db, user.id, String(boardId), String(invitedId)),
    invitationGone,
  );
}

export async function answerInvitation(
  boardId: string,
  accept: boolean,
): Promise<FormState> {
  const user = await requireUser();
  const id = members.answerInvitation(
    db,
    user.id,
    String(boardId),
    accept === true,
  );
  if (!id) return { error: invitationGone };
  live.boards.changed(id);
  revalidatePath("/");
  return {};
}

export async function setMemberRole(
  boardId: string,
  memberId: string,
  role: string,
): Promise<FormState> {
  const user = await requireUser();
  const newRole = parseMemberRole(role);
  if (!newRole) return { error: roleError };
  return saveChange(
    () =>
      members.setMemberRole(
        db,
        user.id,
        String(boardId),
        String(memberId),
        newRole,
      ),
    memberGone,
  );
}

export async function removeMember(
  boardId: string,
  memberId: string,
): Promise<FormState> {
  const user = await requireUser();
  return saveChange(
    () => members.removeMember(db, user.id, String(boardId), String(memberId)),
    memberGone,
  );
}

export async function leaveBoard(boardId: string) {
  const user = await requireUser();
  const id = members.leaveBoard(db, user.id, String(boardId));
  if (id) live.boards.changed(id);
  redirect("/");
}
