import Link from "next/link";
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
        <span className="avatar" title={userName}>
          <span aria-hidden="true">{initials(userName)}</span>
          <span className="hidden">Logged in as {userName}</span>
        </span>
        <LogoutButton />
      </div>
    </header>
  );
}

/** The first letters of the first and last names. */
function initials(name: string) {
  const words = name.trim().split(/\s+/);
  const letters = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  // Spreading keeps letters that take up two characters whole.
  return letters.map((word) => [...word][0] ?? "").join("").toUpperCase();
}
