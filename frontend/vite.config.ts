import { defineConfig } from "vitest/config";
import { svelte } from "@sveltejs/vite-plugin-svelte";

// In development the API calls go to the backend on port 8080 (see ../backend/README.md).
// In production the frontend and the API are served from the same origin.
const backendUrl = process.env.BACKEND_URL ?? "http://localhost:8080";

export default defineConfig({
  plugins: [svelte()],
  server: {
    proxy: {
      "/api": backendUrl,
    },
  },
  test: {
    include: ["src/**/*.test.ts"],
  },
});
