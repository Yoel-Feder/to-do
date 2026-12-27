import Link from "next/link";
import { db } from "@/lib/db";
import { getBell } from "@/lib/notifications";
import { Avatar } from "./avatar";
import { Bell } from "./bell";
import { Logo } from "./logo";
import { LogoutButton } from "./logout-button";

/** The strip at the top of every page once you are logged in. */
export function TopBar({ user }: { user: { id: string; name: string } }) {
  return (
    <header className="top-bar">
      <Link href="/" aria-label="Onward, my boards">
        <Logo />
      </Link>
      <div className="account">
        <Bell loaded={getBell(db, user.id)} />
        <Avatar name={user.name} />
        <span className="hidden">Logged in as {user.name}</span>
        <LogoutButton />
      </div>
    </header>
  );
}
