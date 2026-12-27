// Runs once when the server starts, before it handles requests.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { getMigrations } = await import("better-auth/db/migration");
    const { auth } = await import("./lib/auth");
    const { runMigrations } = await getMigrations(auth.options);
    await runMigrations();

    const { db } = await import("./lib/db");
    const { live } = await import("./lib/live");
    const { createLiveServer } = await import("./lib/live-server");
    live.connect = createLiveServer(db, auth, live.boards);
  }
}
