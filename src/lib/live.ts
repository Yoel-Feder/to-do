import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";

/** An open connection of a page, for its board or for its bell. */
export type Listener = {
  /** Null for the bell, which can change along with any board. */
  boardId: string | null;
  send: (version: string) => void;
  /** Ends it if they may no longer listen, and returns whether it did. */
  cutOffIfRefused: () => boolean;
};

/** Knows who has which board open, and tells them when it changes. */
export class LiveBoards {
  private readonly start = Date.now().toString(36);
  private readonly counts = new Map<string, number>();
  private readonly listeners = new Set<Listener>();

  /** Goes up with every change. Read it before reading the board itself. */
  version(boardId: string) {
    return `${this.start}.${this.counts.get(boardId) ?? 0}`;
  }

  /** Call this after every saved change to a board, or to who is on it. */
  changed(boardId: string) {
    this.counts.set(boardId, (this.counts.get(boardId) ?? 0) + 1);
    this.tell(
      (listener) => listener.boardId === boardId || listener.boardId === null,
    );
  }

  /** Call this when only notifications changed. */
  notified() {
    this.tell((listener) => listener.boardId === null);
  }

  /** Cuts off everyone who may no longer listen, on any board. */
  recheck() {
    for (const listener of [...this.listeners]) listener.cutOffIfRefused();
  }

  /** Tells everyone the version again, in case they missed it. */
  beat() {
    this.tell(() => true);
  }

  join(listener: Listener) {
    this.listeners.add(listener);
    this.tell((other) => other === listener);
  }

  leave(listener: Listener) {
    this.listeners.delete(listener);
  }

  private tell(isMeant: (listener: Listener) => boolean) {
    for (const listener of [...this.listeners].filter(isMeant)) {
      if (listener.cutOffIfRefused()) continue;
      // The bell works out its own version.
      listener.send(this.version(listener.boardId ?? ""));
    }
  }
}

type Live = {
  boards: LiveBoards;
  /** Answers a browser that asks for a live connection. See server.mjs. */
  connect?: (request: IncomingMessage, socket: Duplex, head: Buffer) => void;
};

declare global {
  var onwardLive: Live | undefined;
}

// Next.js loads this file more than once, and server.mjs is outside of it, so
// what they share is kept in a global.
export const live = (globalThis.onwardLive ??= { boards: new LiveBoards() });
