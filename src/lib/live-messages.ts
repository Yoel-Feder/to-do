// What the server and the page say to each other over the live connection. The
// server only ever sends the version of the board, never what is on it.

/** Why the server ended a connection for good. Trying again won't help. */
export const cutOff = { loggedOut: 4401, notOnBoard: 4403 } as const;

/** The server sends the version at least this often, to show it's still there. */
export const beatMs = 25_000;

/**
 * Whether a page showing version `shown` misses changes up to version `latest`.
 * Versions look like "start.count". Counting starts again with the server, so
 * a page from before that may have missed something.
 */
export function isBehind(shown: string, latest: string) {
  const [shownStart, shownCount] = shown.split(".");
  const [latestStart, latestCount] = latest.split(".");
  return shownStart !== latestStart || Number(shownCount) < Number(latestCount);
}
