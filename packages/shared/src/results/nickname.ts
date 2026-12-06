import type { Clock } from "../engine/clock";
import type { RunState } from "../types";

export const NICKNAME_MAX_LENGTH = 16;

const CONTROL_CHARS = /\p{Cc}/u;

/**
 * Trims and validates a player nickname: 1–16 characters (code points),
 * no control characters. Returns null when invalid.
 * Shared by client and server; the server still renders it as plain text.
 */
export function normalizeNickname(raw: string): string | null {
  if (typeof raw !== "string") return null;
  const nickname = raw.trim();
  const length = [...nickname].length;
  if (length < 1 || length > NICKNAME_MAX_LENGTH || CONTROL_CHARS.test(nickname)) return null;
  return nickname;
}

export const AUTO_NICKNAME_MIN = 1000;
export const AUTO_NICKNAME_MAX = 99_999;

/** "Player NNNNN" with a number in 1000–99999. `random` returns [0, 1). */
export function autoNickname(random: () => number): string {
  const span = AUTO_NICKNAME_MAX - AUTO_NICKNAME_MIN + 1;
  const offset = Math.min(span - 1, Math.max(0, Math.floor(random() * span)));
  return `Player ${AUTO_NICKNAME_MIN + offset}`;
}

/** Epoch ms after which the nickname can no longer be entered, or null outside the ending. */
export function nicknameDeadline(state: RunState): number | null {
  if (state.phase !== "ending" || state.endedAt === null) return null;
  return state.endedAt + state.frozenConfig.nicknameTimeoutMs;
}

/**
 * True when the nickname deadline has passed. The UI should then dispatch
 * SKIP_NICKNAME, both from its countdown and right after restoring a snapshot
 * (RESUME first: time while the game was closed does not use up the deadline).
 */
export function isNicknameExpired(state: RunState, clock: Clock): boolean {
  const deadline = nicknameDeadline(state);
  return deadline !== null && clock.now() >= deadline;
}
