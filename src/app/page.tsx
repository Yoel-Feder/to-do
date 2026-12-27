import { redirect } from "next/navigation";
import { LogoutButton } from "@/components/logout-button";
import { getSession } from "@/lib/auth";

export default async function HomePage() {
  const session = await getSession();
  if (!session) redirect("/login");

  return (
    <main className="card">
      <h1>Hi, {session.user.name}</h1>
      <p className="muted">You are logged in as {session.user.email}.</p>
      <LogoutButton />
    </main>
  );
}
