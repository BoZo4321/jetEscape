import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

export default defineConfig({
  server: {
    // `npm run server` (or `npm run mock`) serves the API on localhost:8787; the dev server forwards /api to it.
    proxy: { "/api": { target: `http://127.0.0.1:${process.env["API_PORT"] ?? process.env["MOCK_PORT"] ?? 8787}`, changeOrigin: true } },
  },
  build: {
    rollupOptions: {
      // Game at /, operator page at /admin.html (no game engine).
      input: {
        main: fileURLToPath(new URL("./index.html", import.meta.url)),
        admin: fileURLToPath(new URL("./admin.html", import.meta.url)),
      },
    },
  },
  resolve: {
    alias: {
      "@jetescape/shared": fileURLToPath(new URL("../../packages/shared/src/index.ts", import.meta.url)),
    },
  },
});
