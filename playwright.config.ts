import { defineConfig } from "@playwright/test";

// Runs against the built Worker with a local D1 database and R2 bucket.
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  use: {
    baseURL: "http://127.0.0.1:8787",
    launchOptions: {
      args: [
        "--use-fake-ui-for-media-stream",
        "--use-fake-device-for-media-stream",
      ],
    },
  },
  webServer: {
    command: "npm run db:local && npm start -- --port 8787",
    url: "http://127.0.0.1:8787",
    reuseExistingServer: !process.env.CI,
  },
});
