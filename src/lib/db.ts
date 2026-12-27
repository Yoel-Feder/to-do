import { mkdirSync } from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { applySchema } from "./schema";

const databasePath = process.env.DATABASE_PATH ?? "data/app.db";
mkdirSync(path.dirname(databasePath), { recursive: true });

export const db = new Database(databasePath);
db.pragma("busy_timeout = 5000");
db.pragma("journal_mode = WAL");
applySchema(db);
