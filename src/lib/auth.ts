import { mkdirSync } from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { headers } from "next/headers";
import { createAuth } from "./create-auth";

const databasePath = process.env.DATABASE_PATH ?? "data/app.db";
mkdirSync(path.dirname(databasePath), { recursive: true });

const database = new Database(databasePath);
database.pragma("journal_mode = WAL");
database.pragma("busy_timeout = 5000");

export const auth = createAuth(database);

export async function getSession() {
  return auth.api.getSession({ headers: await headers() });
}
