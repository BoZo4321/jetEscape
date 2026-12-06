import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    // Offline play: after the first load (QR scan) the service worker keeps the whole game on the phone.
    VitePWA({
      // A new version waits until every tab of the game is closed: never reload in the middle of a run.
      registerType: "prompt",
      injectRegister: false, // registered from main.ts only, so admin and leaderboard pages have no service worker
      manifest: false, // no install prompt needed: the game runs in the browser
      workbox: {
        globPatterns: ["**/*.{js,css,html,png,svg,ico}"],
        // Live, read-only pages: never cached for offline (they only make sense with the server).
        globIgnores: ["admin.html", "assets/admin-*", "leaderboard.html", "assets/leaderboard-*"],
        navigateFallback: "/index.html",
        // API, admin, leaderboard and health always go to the network (results are queued by the outbox instead).
        navigateFallbackDenylist: [/^\/api\//, /^\/admin/, /^\/leaderboard/, /^\/health/],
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
      // Game at /, booth screen at /admin.html, players' leaderboard at /leaderboard.html (no game engine).
      input: {
        main: fileURLToPath(new URL("./index.html", import.meta.url)),
        admin: fileURLToPath(new URL("./admin.html", import.meta.url)),
        leaderboard: fileURLToPath(new URL("./leaderboard.html", import.meta.url)),
      },
    },
  },
  resolve: {
    alias: {
      "@jetescape/shared": fileURLToPath(new URL("../../packages/shared/src/index.ts", import.meta.url)),
    },
  },
});
