/** A circle with someone's initials. Whatever it is next to says their name. */
export function Avatar({ name, isYou }: { name: string; isYou?: boolean }) {
  return (
    <span
      className={isYou ? "avatar you" : "avatar"}
      title={isYou ? `${name} (you)` : name}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}

/** The first letters of the first and last names. */
function initials(name: string) {
  const words = name.trim().split(/\s+/);
  const letters = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  // Spreading keeps letters that take up two characters whole.
  return letters.map((word) => [...word][0] ?? "").join("").toUpperCase();
}
