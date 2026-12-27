import { betterAuth } from "better-auth";
import type Database from "better-sqlite3";

export function createAuth(database: Database.Database) {
  return betterAuth({
    database,
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
    },
  });
}
