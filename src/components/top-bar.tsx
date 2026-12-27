import Link from "next/link";
import { Avatar } from "./avatar";
import { Logo } from "./logo";
import { LogoutButton } from "./logout-button";

/** The strip at the top of every page once you are logged in. */
export function TopBar({ userName }: { userName: string }) {
  return (
    <header className="top-bar">
      <Link href="/" aria-label="Onward, my boards">
        <Logo />
      </Link>
      <div className="account">
        <Avatar name={userName} />
        <span className="hidden">Logged in as {userName}</span>
        <LogoutButton />
      </div>
    </header>
  );
}
