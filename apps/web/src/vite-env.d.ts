/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Backend origin, e.g. "https://booth.example". Empty: same origin (dev proxy). */
  readonly VITE_API_URL?: string;
}
