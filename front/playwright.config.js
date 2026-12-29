import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  timeout: 10000,
  expect: { timeout: 2000 },
  use: { baseURL: "http://127.0.0.1:53108" },
  webServer: [
    {
      command: "python tests/fixture_server.py",
      url: "http://127.0.0.1:53109/",
      reuseExistingServer: false,
    },
    {
      command: "npm run dev -- --port 53108 --strictPort",
      url: "http://127.0.0.1:53108/",
      env: { VITE_API_PROXY_TARGET: "http://127.0.0.1:53109" },
      reuseExistingServer: false,
    },
  ],
});
