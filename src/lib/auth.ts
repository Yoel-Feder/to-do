import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createAuth } from "./create-auth";
import { db } from "./db";
import { live } from "./live";

export const auth = createAuth(db, () => live.boards.recheck());

export async function getSession() {
  return auth.api.getSession({ headers: await headers() });
}

/** The logged-in user. Sends everyone else to the login page. */
export async function requireUser() {
  const session = await getSession();
  if (!session) redirect("/login");
  return session.user;
}
