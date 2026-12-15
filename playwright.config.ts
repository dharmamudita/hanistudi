import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  workers: 2,
  use: {
    baseURL: "http://127.0.0.1:3210",
    channel: process.env.BROWSER_CHANNEL || "chrome",
    reducedMotion: "reduce",
  },
  webServer: {
    command: "npm run start -w apps/web -- -p 3210 -H 127.0.0.1",
    url: "http://127.0.0.1:3210/login",
    timeout: 60000,
  },
});
