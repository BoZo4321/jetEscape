/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  /** Backend origin, e.g. "https://booth.example". Empty: same origin (dev proxy). */
  readonly VITE_API_URL?: string;
  /** Public game URL encoded in the admin QR code. Empty: the origin the admin page is served from. */
  readonly VITE_PUBLIC_URL?: string;
  /** "true" / "false" forces test helpers on / off (default: on in dev, off in build). */
  readonly VITE_TEST?: string;
}
