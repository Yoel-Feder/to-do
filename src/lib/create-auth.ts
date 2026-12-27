import { betterAuth } from "better-auth";
import type Database from "better-sqlite3";

/** `onLogout` is called after someone's session has ended. */
export function createAuth(database: Database.Database, onLogout?: () => void) {
  return betterAuth({
    database,
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
    },
    databaseHooks: {
      session: { delete: { after: async () => onLogout?.() } },
    },
  });
}
