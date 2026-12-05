import { compareRuns, UNITS_PER_POINT } from "@jetescape/shared";

/** [nickname, score in points, ranked time in ms]. C10 replaces this local store with the API. */
export type LbEntry = [string, number, number];

export const LB_KEY = "bb_lb3";
const LB_KEEP = 50;

export interface LbStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const isEntry = (x: unknown): x is LbEntry =>
  Array.isArray(x) && x.length === 3 && typeof x[0] === "string" && Number.isFinite(x[1]) && Number.isFinite(x[2]);

const toUnits = (points: number): number => Math.round(points * UNITS_PER_POINT);

/** Score desc, then time asc; equal runs keep the order they were saved in. */
export function sortLb(list: readonly LbEntry[]): LbEntry[] {
  return list
    .map((e, i) => ({ e, r: { id: String(i).padStart(6, "0"), scoreUnits: toUnits(e[1]), timeMs: e[2], submittedAt: i } }))
    .sort((a, b) => compareRuns(a.r, b.r))
    .map((x) => x.e);
}

export function getLb(store: LbStorage | null = storage()): LbEntry[] {
  try {
    const v: unknown = JSON.parse(store?.getItem(LB_KEY) ?? "null");
    if (Array.isArray(v)) return v.filter(isEntry);
  } catch {
    /* corrupt or unavailable storage: start empty */
  }
  return [];
}

/** Saves a run and returns the sorted list. */
export function addLb(name: string, scoreUnits: number, timeMs: number, store: LbStorage | null = storage()): LbEntry[] {
  const list = sortLb([...getLb(store), [name, scoreUnits / UNITS_PER_POINT, timeMs]]).slice(0, LB_KEEP);
  try {
    store?.setItem(LB_KEY, JSON.stringify(list));
  } catch {
    /* storage full or blocked: keep the in-memory list */
  }
  return list;
}

export function lbUnits(e: LbEntry): number {
  return toUnits(e[1]);
}

function storage(): LbStorage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

