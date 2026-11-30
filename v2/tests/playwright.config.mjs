import { defineConfig } from "@playwright/test";
import { fileURLToPath } from "node:url";
const origin = `http://127.0.0.1:${process.env.V2_PREVIEW_PORT || 4392}`;
export default defineConfig({
  testDir: ".",
  testMatch: "*.spec.mjs",
  fullyParallel: false,
  workers: 1,
  timeout: 30000,
  outputDir: "./test-results",
  use: {
    baseURL: origin,
    browserName: "chromium",
    channel: process.platform === "win32" ? "msedge" : undefined,
    trace: "retain-on-failure",
  },
  webServer: {
    command: "node v2/serve.mjs",
    cwd: fileURLToPath(new URL("../../", import.meta.url)),
    url: `${origin}/v2/`,
    reuseExistingServer: !process.env.CI,
  },
});
