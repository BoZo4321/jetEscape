import { api } from "./client";
import type { EventConfig } from "./types";

/**
 * Active event from GET /api/config, cached in localStorage for offline play.
 * Never fetched (first visit fully offline) → eventId "local": the run is played but kept on the phone only.
 */
export const LOCAL_EVENT = "local";
const KEY = "bb_event";

function load(): EventConfig | null {
  try {
    const raw = localStorage.getItem(KEY);
    const v: unknown = raw ? JSON.parse(raw) : null;
    if (typeof v === "object" && v !== null && typeof (v as EventConfig).eventId === "string") return v as EventConfig;
  } catch {
    /* no storage or bad JSON */
  }
  return null;
}

let current: EventConfig | null = typeof localStorage === "undefined" ? null : load();

export const currentEventId = (): string => current?.eventId ?? LOCAL_EVENT;

/** Fetches the active event; on failure keeps the cached one. */
export async function refreshConfig(): Promise<void> {
  try {
    current = await api.getConfig();
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* offline: keep cached config */
  }
}
