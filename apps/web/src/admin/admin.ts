import QRCode from "qrcode";
import { apiBase, isEntry } from "../api/client";
import type { LeaderboardEntry } from "../api/types";
import { HIGHLIGHT_MS, entryKey, freshKeys, scoreText, textEl, timeText } from "../board/board";

/**
 * Booth screen (read-only, staff only – players get /leaderboard): big QR to the game,
 * counters, top 10; new results glow for a few seconds; every run behind "All results".
 */
interface Results {
  runs: LeaderboardEntry[];
  completedRuns: number;
  rescues: number;
}

const POLL_MS = 3000;
const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const ENDING: Record<LeaderboardEntry["ending"], [string, boolean]> = {
  hero: ["Yes · Kodee rescued", true],
  survivor: ["Yes", true],
  "system-failure": ["No", false],
};

export const gameUrl = (): string => (import.meta.env.VITE_PUBLIC_URL ?? "").trim() || `${location.origin}/`;

async function drawQr(): Promise<void> {
  const url = gameUrl();
  const png = await QRCode.toDataURL(url, { width: 1000, margin: 1, errorCorrectionLevel: "M" });
  el<HTMLImageElement>("qr").src = png;
  el("qrUrl").textContent = url;
}

function isResults(x: unknown): x is Results {
  if (typeof x !== "object" || x === null) return false;
  const r = x as Record<string, unknown>;
  return (
    typeof r["completedRuns"] === "number" &&
    typeof r["rescues"] === "number" &&
    Array.isArray(r["runs"]) &&
    r["runs"].every(isEntry)
  );
}

/** Restarts a CSS animation on `node` by toggling `cls`. */
function flash(node: HTMLElement, cls: string): void {
  node.classList.remove(cls);
  void node.offsetWidth;
  node.classList.add(cls);
  setTimeout(() => node.classList.remove(cls), HIGHLIGHT_MS);
}

function setCounter(id: string, value: number): void {
  const b = el(id);
  const text = String(value);
  if (b.textContent !== text && b.textContent !== "–") flash(b.parentElement!, "bump");
  b.textContent = text;
}

/** When each new result appeared: rows are redrawn every poll, the glow continues where it was. */
const glowSince = new Map<string, number>();

function markNew(node: HTMLElement, run: LeaderboardEntry): void {
  const since = glowSince.get(entryKey(run));
  if (since === undefined) return;
  node.classList.add("new");
  node.style.animationDelay = `${since - Date.now()}ms`;
}

function renderTop(runs: readonly LeaderboardEntry[]): void {
  const top = el<HTMLOListElement>("top");
  if (runs.length === 0) {
    top.replaceChildren(textEl("li", "No results yet – be the first!", "empty"));
    return;
  }
  top.replaceChildren(
    ...runs.slice(0, 10).map((run, i) => {
      const li = document.createElement("li");
      if (run.ending === "hero") li.classList.add("hero");
      markNew(li, run);
      li.append(
        textEl("span", `${i + 1}.`, "rank"),
        textEl("span", run.nickname, "name"),
        textEl("span", scoreText(run.score), "score"),
        textEl("span", timeText(run.timeMs), "time"),
      );
      return li;
    }),
  );
}

function renderAll(runs: readonly LeaderboardEntry[]): void {
  const body = el<HTMLTableSectionElement>("rows");
  body.replaceChildren(
    ...runs.map((run, i) => {
      const row = document.createElement("tr");
      markNew(row, run);
      const [label, survived] = ENDING[run.ending];
      row.append(
        textEl("td", String(i + 1)),
        textEl("td", run.nickname),
        textEl("td", label, survived ? "yes" : "no"),
        textEl("td", scoreText(run.score), "num"),
        textEl("td", timeText(run.timeMs), "num"),
      );
      return row;
    }),
  );
  el("allBtn").textContent = `All results (${runs.length})`;
}

let known: Set<string> | null = null;

function render(r: Results): void {
  const now = Date.now();
  for (const k of freshKeys(known, r.runs)) glowSince.set(k, now);
  for (const [k, since] of glowSince) if (now - since >= HIGHLIGHT_MS) glowSince.delete(k);
  known = new Set(r.runs.map(entryKey));
  setCounter("runs", r.completedRuns);
  setCounter("rescues", r.rescues);
  renderTop(r.runs);
  renderAll(r.runs);
}

async function poll(): Promise<void> {
  try {
    const res = await fetch(`${apiBase()}/api/results`, { cache: "no-store" });
    const data: unknown = await res.json();
    if (!res.ok || !isResults(data)) throw new Error("bad response");
    render(data);
    el("status").textContent = "";
  } catch {
    el("status").textContent = "server not reachable";
  }
  setTimeout(() => void poll(), POLL_MS);
}

const dialog = el<HTMLDialogElement>("all");
el("allBtn").onclick = () => dialog.showModal();
el("allClose").onclick = () => dialog.close();

void drawQr();
void poll();
