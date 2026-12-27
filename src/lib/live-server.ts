import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import type Database from "better-sqlite3";
import { WebSocketServer, type WebSocket } from "ws";
import { findRole } from "./access";
import type { createAuth } from "./create-auth";
import type { LiveBoards, Listener } from "./live";
import { beatMs, cutOff } from "./live-messages";
import { bellVersion } from "./notifications";

/** Returns the function that answers browsers asking for a live connection. */
export function createLiveServer(
  db: Database.Database,
  auth: ReturnType<typeof createAuth>,
  boards: LiveBoards,
) {
  // Browsers have nothing to say, so anything long is refused.
  const server = new WebSocketServer({ noServer: true, maxPayload: 1024 });
  const answered = new WeakSet<WebSocket>();

  setInterval(() => {
    // Someone whose connection was lost without a goodbye doesn't answer.
    for (const socket of server.clients) {
      if (!answered.delete(socket)) socket.terminate();
      else socket.ping();
    }
    boards.beat();
  }, beatMs).unref();

  // Written as Better Auth saves dates, which can be compared as text.
  const findSession = db.prepare(
    "select 1 from session where id = ? and expiresAt > ?",
  );

  async function connect(
    request: IncomingMessage,
    socket: Duplex,
    head: Buffer,
  ) {
    socket.on("error", () => socket.destroy());
    // Browsers send cookies along from any website, but also say which it is.
    if (!isSameSite(request)) {
      socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
      return;
    }
    const session = await auth.api.getSession({
      headers: new Headers({ cookie: request.headers.cookie ?? "" }),
      // There is no way to send the browser a new cookie here.
      query: { disableCookieCache: true, disableRefresh: true },
    });
    const { searchParams } = new URL(request.url ?? "", "http://localhost");
    const boardId = searchParams.has("bell")
      ? null
      : (searchParams.get("board") ?? "");
    const refusal = () => {
      const isLoggedIn =
        session && findSession.get(session.session.id, new Date().toISOString());
      if (!isLoggedIn) return cutOff.loggedOut;
      if (boardId !== null && !findRole(db, session.user.id, boardId)) {
        return cutOff.notOnBoard;
      }
      return null;
    };

    server.handleUpgrade(request, socket, head, (webSocket) => {
      answered.add(webSocket);
      webSocket.on("pong", () => answered.add(webSocket));
      webSocket.on("error", () => webSocket.terminate());
      const listener: Listener = {
        boardId,
        send: (version) =>
          webSocket.send(
            boardId === null && session
              ? bellVersion(db, session.user.id)
              : version,
          ),
        cutOffIfRefused: () => {
          const code = refusal();
          if (code === null) return false;
          boards.leave(listener);
          webSocket.close(code);
          return true;
        },
      };
      // Refused only now, because browsers don't tell a page why a connection
      // could not be made, and it would keep trying.
      if (listener.cutOffIfRefused()) return;
      webSocket.on("close", () => boards.leave(listener));
      boards.join(listener);
    });
  }

  return (request: IncomingMessage, socket: Duplex, head: Buffer) => {
    connect(request, socket, head).catch((error) => {
      console.error("Could not make a live connection.", error);
      socket.destroy();
    });
  };
}

/** Compares the same addresses as Next.js does for server actions. */
function isSameSite({ headers }: IncomingMessage) {
  const forwarded = headers["x-forwarded-host"];
  const host =
    (typeof forwarded === "string" ? forwarded.split(",")[0].trim() : "") ||
    headers.host;
  return (
    !!headers.origin &&
    URL.canParse(headers.origin) &&
    new URL(headers.origin).host === host
  );
}
