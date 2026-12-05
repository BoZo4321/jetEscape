import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

export default defineConfig({
  server: {
    // `npm run mock` serves the API on localhost:8787; the dev server forwards /api to it.
    proxy: { "/api": { target: `http://127.0.0.1:${process.env["MOCK_PORT"] ?? 8787}`, changeOrigin: true } },
  },
  resolve: {
    alias: {
      "@jetescape/shared": fileURLToPath(new URL("../../packages/shared/src/index.ts", import.meta.url)),
    },
  },
});
