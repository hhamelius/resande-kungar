import { defineConfig, devices } from "@playwright/test";

// Browser tests in e2e/. They run against the Vite dev server with the API mocked in each test,
// so neither the backend nor the database is needed.
export default defineConfig({
  testDir: "e2e",
  use: {
    baseURL: "http://localhost:5173",
    trace: "off",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npx vite --port 5173 --strictPort",
    url: "http://localhost:5173",
    reuseExistingServer: !process.env.CI,
  },
});
