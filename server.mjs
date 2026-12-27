// Runs the app with Next.js, and the live connections of open boards beside it.
// `node server.mjs dev` and `node server.mjs start` take the same -p and -H
// options as `next dev` and `next start`.
import { createServer, Server } from "node:http";
import { parseArgs } from "node:util";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    port: { type: "string", short: "p" },
    hostname: { type: "string", short: "H" },
  },
});
const dev = positionals[0] === "dev";
const port = Number(values.port ?? process.env.PORT ?? 3000);
const { hostname } = values;

// Next.js and React read this while they load, so it has to be set first.
process.env.NODE_ENV = dev ? "development" : "production";
const { default: next } = await import("next");

// Next.js answers every WebSocket on the server it knows, and would cut off
// ours. So it gets a stand-in that never listens, and only the ones for it.
const standIn = new Server();
const app = next({ dev, port, hostname, httpServer: standIn });
await app.prepare();
const handle = app.getRequestHandler();

const server = createServer((request, response) => handle(request, response));
server.on("upgrade", (request, socket, head) => {
  if (request.url?.split("?")[0] === "/api/live") {
    // Made in src/instrumentation.ts, which Next.js runs when it starts.
    const connect = globalThis.onwardLive?.connect;
    if (connect) connect(request, socket, head);
    else socket.destroy();
  } else if (!dev || !standIn.emit("upgrade", request, socket, head)) {
    // Only `npm run dev` has another one, to show changed code. Next.js starts
    // listening for it at the first request, and until then browsers try again.
    socket.destroy();
  }
});
server.on("error", (error) => {
  console.error(
    error.code === "EADDRINUSE"
      ? `Port ${port} is already in use. Stop what is running there first.`
      : error,
  );
  process.exit(1);
});
server.listen(port, hostname, () => {
  console.log(`Onward is ready on http://${hostname ?? "localhost"}:${port}`);
});
