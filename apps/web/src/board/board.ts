import { formatScore, UNITS_PER_POINT } from "@jetescape/shared";
import type { LeaderboardEntry } from "../api/types";

/** Helpers shared by the read-only boards: the booth screen (/admin) and the players' page (/leaderboard). */

/** Stable identity of a stored run: nicknames are unique per event, createdAt is the receive time. */
export const entryKey = (e: LeaderboardEntry): string => `${e.createdAt}\u0000${e.nickname}`;

/**
 * Keys of runs that appeared since the previous poll. The first poll (previous = null)
 * marks nothing, so opening the screen does not light up every row.
 */
export function freshKeys(previous: ReadonlySet<string> | null, list: readonly LeaderboardEntry[]): Set<string> {
  const fresh = new Set<string>();
  if (previous === null) return fresh;
  for (const e of list) {
    const k = entryKey(e);
    if (!previous.has(k)) fresh.add(k);
  }
  return fresh;
}

/** Score as the game shows it: one decimal, truncated (90.666 -> "90.6", never "90.7"). */
export const scoreText = (score: number): string => formatScore(Math.round(score * UNITS_PER_POINT));

/** Time at the terminals, mm:ss. */
export const timeText = (ms: number): string =>
  `${String(Math.floor(ms / 60000)).padStart(2, "0")}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;

/** Text-only cell content: nicknames are never rendered as HTML. */
export function textEl<K extends keyof HTMLElementTagNameMap>(tag: K, text: string, className = ""): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  el.textContent = text;
  if (className) el.className = className;
  return el;
}

/** Players' leaderboard page with their own row highlighted (never /admin, which is the staff screen). */
export const leaderboardUrl = (nickname: string): string => `/leaderboard?me=${encodeURIComponent(nickname)}`;

/** The player's own nickname from the page URL (?me=), or null. */
export function myNickname(search: string): string | null {
  const me = new URLSearchParams(search).get("me")?.trim();
  return me ? me : null;
}

/** How long a new result stays highlighted. */
export const HIGHLIGHT_MS = 6000;
