import { useEffect, useState, useTransition } from "react";
import { refreshBoard } from "@/app/actions/boards";
import { beatMs, cutOff, isBehind } from "@/lib/live-messages";

/**
 * Shows the board again whenever someone changes it. `version` is the one on
 * the page now. Returns whether the user was cut off, because they logged out
 * or are no longer on the board.
 */
export function useLiveBoard(boardId: string, version: string) {
  // The newest version the server told of, or null while there is no connection.
  const [latest, setLatest] = useState<string | null>(null);
  const [isCutOff, setCutOff] = useState(false);
  const [failures, setFailures] = useState(0);
  const [refreshing, startRefreshing] = useTransition();
  const mustRefresh =
    !isCutOff && !refreshing && latest !== null && isBehind(version, latest);

  useEffect(
    () =>
      stayConnected(`board=${encodeURIComponent(boardId)}`, setLatest, () => {
        setCutOff(true);
      }),
    [boardId],
  );

  useEffect(() => {
    if (!mustRefresh) return;
    // The short wait is for several changes at once, and for the user's own
    // changes, which are already on their way to this page.
    const wait = failures === 0 ? 100 : Math.min(500 * 2 ** failures, 15_000);
    const timer = setTimeout(() => {
      startRefreshing(async () => {
        // Not router.refresh(), which loads the whole page anew if it fails,
        // and loses what was typed.
        try {
          await refreshBoard(boardId);
          setFailures(0);
        } catch {
          setFailures((count) => count + 1);
        }
      });
    }, wait);
    return () => clearTimeout(timer);
  }, [mustRefresh, failures, boardId]);

  return isCutOff;
}

/**
 * Connects, and connects again whenever that is lost. `query` says what to
 * listen to. Returns how to stop.
 */
export function stayConnected(
  query: string,
  onVersion: (version: string | null) => void,
  onCutOff: () => void,
) {
  let current: WebSocket | null = null;
  let tries = 0;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let silence: ReturnType<typeof setTimeout> | undefined;

  function connect() {
    clearTimeout(retry);
    const url = new URL("/api/live", window.location.href);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    url.search = query;
    const socket = new WebSocket(url);
    current = socket;
    listenForSilence();

    socket.onmessage = ({ data }) => {
      if (socket !== current) return;
      tries = 0;
      listenForSilence();
      onVersion(String(data));
    };
    socket.onclose = ({ code }) => {
      if (socket !== current) return;
      if (code === cutOff.loggedOut || code === cutOff.notOnBoard) {
        stop();
        onCutOff();
      } else {
        reconnect();
      }
    };
  }

  /** Lets go of the connection first, as closing a dead one can take minutes. */
  function drop() {
    const socket = current;
    current = null;
    clearTimeout(silence);
    socket?.close();
    onVersion(null);
  }

  function reconnect() {
    drop();
    clearTimeout(retry);
    // Not everyone at the same moment after the server was down.
    const wait = Math.min(500 * 2 ** tries, 10_000) * (0.5 + Math.random() / 2);
    tries += 1;
    retry = setTimeout(connect, wait);
  }

  function listenForSilence() {
    clearTimeout(silence);
    silence = setTimeout(reconnect, beatMs * 2.5);
  }

  /** Doesn't sit out the wait when there is a reason to try now. */
  function hurry() {
    if (current || document.visibilityState === "hidden") return;
    tries = 0;
    connect();
  }

  function stop() {
    window.removeEventListener("offline", reconnect);
    window.removeEventListener("online", hurry);
    document.removeEventListener("visibilitychange", hurry);
    clearTimeout(retry);
    drop();
  }

  window.addEventListener("offline", reconnect);
  window.addEventListener("online", hurry);
  document.addEventListener("visibilitychange", hurry);
  retry = setTimeout(connect);
  return stop;
}
