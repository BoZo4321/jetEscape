/**
 * Minigame data that decides correctness. The phone shows it and the shared evaluators score
 * against it, so client and server always agree. Texts and explanations stay in the front end.
 */

// ---------- Binary Lock ----------

/**
 * The 4-digit code of a run (1000–9999), derived from the run ID so the server can check
 * the answer without the phone sending the code. FNV-1a 32-bit hash.
 */
export function binaryCode(runId: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < runId.length; i++) {
    h ^= runId.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return 1000 + (h % 9000);
}

/** One 4-bit group per decimal digit, as shown on the terminal (2026 -> 0010 0000 0010 0110). */
export function toBCD(n: number): string[] {
  return String(n)
    .split("")
    .map((d) => (+d).toString(2).padStart(4, "0"));
}

// ---------- Call Stack ----------

export const STACK_CODE = [
  "function main() { load(); }",
  "function load() {",
  "  check();",
  "  open();",
  "}",
  "function check() { validate(); }",
  "function validate() {",
  "  // BREAKPOINT: paused here",
  "}",
  "function open() { /* ... */ }",
] as const;
/** Active frames at the pause point, bottom -> top. */
export const STACK_ANSWER = ["main", "load", "check", "validate"] as const;
/** Cards the player can place (open() is a distractor: it has not started yet). */
export const STACK_CHOICES = ["validate", "open", "main", "check", "load"] as const;

// ---------- Regex Firewall ----------

/** Sample codes and the expected verdict (1 = ALLOW, 0 = BLOCK) for ^[A-Z]{2}[0-9]{3}$. */
export const REGEX_CODES: readonly (readonly [string, 0 | 1])[] = [
  ["AB123", 1],
  ["ABC123", 0],
  ["XY987", 1],
  ["AB12", 0],
  ["123AB", 0],
];
/** Predefined patterns: shown as text, never executed on player input. */
export const REGEX_RULES = ["^[A-Z]{2}[0-9]{3}$", "^[A-Z]+[0-9]+$", "^[0-9]{3}[A-Z]{2}$"] as const;
export const REGEX_CORRECT_RULE = 0;

// ---------- Merge Conflict ----------

export type MergeSide = "yours" | "incoming";
/** [title, requirement, your line, incoming line, correct side] per conflict block. */
export const MERGE_CONFLICTS: readonly (readonly [string, string, string, string, MergeSide])[] = [
  ["DOOR CONTROL", "Door must be UNLOCKED", "door.lock()", "door.unlock()", "incoming"],
  ["ALARM SYSTEM", "Alarm must be OFF", "alarm.disable()", "alarm.enable()", "yours"],
  ["BACKUP SYSTEM", "Backup must be ON", "backup.start()", "backup.stop()", "yours"],
];

// ---------- Find & Fix Bug ----------

export const BUG_CODE = [
  "def can_escape(keys, power):",
  "    if keys >= 3:",
  "        if power <= 50:",
  "            return True",
  "    return False",
] as const;
/** 0-based index of the faulty line in BUG_CODE. */
export const BUG_LINE = 2;
export const BUG_FIXES = ["        if power >= 50:", "        if power > 50:", "        if power == 50:"] as const;
export const BUG_CORRECT_FIX = 0;
