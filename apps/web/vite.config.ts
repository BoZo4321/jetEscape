import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    // Offline play: after the first load (QR scan) the service worker keeps the whole game on the phone.
    VitePWA({
      // A new version waits until every tab of the game is closed: never reload in the middle of a run.
      registerType: "prompt",
      injectRegister: false, // registered from main.ts only, so the admin page has no service worker
      manifest: false, // no install prompt needed: the game runs in the browser
      workbox: {
        globPatterns: ["**/*.{js,css,html,png,svg,ico}"],
        globIgnores: ["admin.html", "assets/admin-*"],
        navigateFallback: "/index.html",
        // API, admin and health always go to the network (results are queued by the outbox instead).
        navigateFallbackDenylist: [/^\/api\//, /^\/admin/, /^\/health/],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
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
