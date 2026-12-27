import Database from "better-sqlite3";
import { getMigrations } from "better-auth/db/migration";
import { beforeEach, expect, test } from "vitest";
import { createAuth } from "./create-auth";

const origin = "http://localhost:3000";
const ada = { name: "Ada", email: "ada@example.com", password: "correct-horse" };
const bob = { name: "Bob", email: "bob@example.com", password: "battery-staple" };

let database: Database.Database;
let auth: ReturnType<typeof createAuth>;

beforeEach(async () => {
  database = new Database(":memory:");
  auth = createAuth(database);
  await (await getMigrations(auth.options)).runMigrations();
});

function post(path: string, body: object, cookie = "") {
  return auth.handler(
    new Request(`${origin}/api/auth${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", origin, cookie },
      body: JSON.stringify(body),
    }),
  );
}

function cookieFrom(response: Response) {
  return response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");
}

function sessionFor(cookie: string) {
  return auth.api.getSession({ headers: new Headers({ cookie }) });
}

test("signing up logs the user in", async () => {
  const response = await post("/sign-up/email", ada);
  expect(response.status).toBe(200);
  expect(response.headers.get("set-cookie")).toMatch(/HttpOnly/i);
  const session = await sessionFor(cookieFrom(response));
  expect(session?.user.email).toBe(ada.email);
});

test("passwords are stored hashed", async () => {
  await post("/sign-up/email", ada);
  const row = database.prepare("select password from account").get() as {
    password: string;
  };
  expect(row.password).toBeTruthy();
  expect(row.password).not.toContain(ada.password);
});

test("an email can only be used once, whatever its case", async () => {
  await post("/sign-up/email", ada);
  const again = await post("/sign-up/email", { ...ada, email: "ADA@example.com" });
  expect(again.ok).toBe(false);
  expect(database.prepare("select count(*) as n from user").get()).toEqual({ n: 1 });
});

test("short passwords are rejected", async () => {
  const response = await post("/sign-up/email", { ...ada, password: "short" });
  expect(response.status).toBe(400);
});

test("login needs the right password", async () => {
  await post("/sign-up/email", ada);
  const wrong = await post("/sign-in/email", { ...ada, password: "wrong-password" });
  expect(wrong.status).toBe(401);
  expect(await sessionFor(cookieFrom(wrong))).toBeNull();
  const right = await post("/sign-in/email", ada);
  expect((await sessionFor(cookieFrom(right)))?.user.name).toBe("Ada");
});

test("users have separate sessions, and logout ends only one", async () => {
  const adaCookie = cookieFrom(await post("/sign-up/email", ada));
  const bobCookie = cookieFrom(await post("/sign-up/email", bob));
  expect((await post("/sign-out", {}, adaCookie)).status).toBe(200);
  expect(await sessionFor(adaCookie)).toBeNull();
  expect((await sessionFor(bobCookie))?.user.email).toBe(bob.email);
});
