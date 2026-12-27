import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createAuth } from "./create-auth";
import { db } from "./db";

export const auth = createAuth(db);

export async function getSession() {
  return auth.api.getSession({ headers: await headers() });
}

/** The logged-in user. Sends everyone else to the login page. */
export async function requireUser() {
  const session = await getSession();
  if (!session) redirect("/login");
  return session.user;
}
