import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

if (existsSync(".env.local")) {
  console.log(".env.local already exists, leaving it alone.");
} else {
  const secret = randomBytes(32).toString("base64");
  const env = readFileSync(".env.example", "utf8")
    .replace(/^#.*\r?\n/, "")
    .replace(/^BETTER_AUTH_SECRET=.*$/m, `BETTER_AUTH_SECRET=${secret}`);
  writeFileSync(".env.local", env);
  console.log("Created .env.local.");
}
