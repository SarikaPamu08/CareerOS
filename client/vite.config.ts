import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Vite configuration for the React + Tailwind frontend (used in local dev mode)
export default defineConfig(({ mode }) => {
  // Read PORT from the root .env file if set, defaulting to 3000
  const env = loadEnv(mode, "..", "");
  const apiPort = env.PORT || process.env.PORT || "3000";

  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 5173,
      // Forward /api requests from the frontend dev server (5173) to Express
      proxy: {
        "/api": {
          target: `http://localhost:${apiPort}`,
          changeOrigin: true,
        },
      },
    },
  };
});
