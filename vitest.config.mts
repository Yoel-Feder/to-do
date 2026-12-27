import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    env: {
      BETTER_AUTH_SECRET: "only-used-by-the-automated-tests-0123456789",
      BETTER_AUTH_URL: "http://localhost:3000",
    },
  },
});
