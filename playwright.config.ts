import { defineConfig, devices } from "@playwright/test";

// one stand-in port per run, shared with the workers through the environment
process.env.STUB_PORT ??= String(4200 + Math.floor(Math.random() * 700));
process.env.APP_PORT ??= "3123";
const base = `http://localhost:${process.env.APP_PORT}`;

export default defineConfig({
  testDir: "tests/e2e",
  // one database behind every test, so one at a time
  workers: 1,
  fullyParallel: false,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  // channel: the Chrome already installed, so no browser download
  use: { baseURL: base, channel: "chrome", trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { viewport: { width: 1280, height: 900 } } },
    { name: "phone", testMatch: /journeys\.spec\.ts/, use: { ...devices["Pixel 7"], channel: "chrome" } },
  ],
  webServer: {
    command: "node tests/support/serve.mjs",
    url: `${base}/api/keepalive`,
    timeout: 300_000,
    reuseExistingServer: false,
    stdout: "ignore",
    stderr: "pipe",
    env: { STUB_PORT: process.env.STUB_PORT, APP_PORT: process.env.APP_PORT },
  },
});
