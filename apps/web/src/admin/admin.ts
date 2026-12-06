import QRCode from "qrcode";
import { apiBase, isEntry } from "../api/client";
import type { LeaderboardEntry } from "../api/types";
import { fmtT } from "../ui/hud";

/** Admin screen (read-only): QR to the game, counters and every run of the active event. */
interface Results {
  runs: (LeaderboardEntry & { runId: string })[];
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
  const png = await QRCode.toDataURL(url, { width: 720, margin: 2, errorCorrectionLevel: "M" });
  el<HTMLImageElement>("qr").src = png;
  el<HTMLAnchorElement>("qrDownload").href = png;
  el("qrUrl").textContent = url;
}

function isResults(x: unknown): x is Results {
  if (typeof x !== "object" || x === null) return false;
  const r = x as Record<string, unknown>;
  return (
    typeof r["completedRuns"] === "number" &&
    typeof r["rescues"] === "number" &&
    Array.isArray(r["runs"]) &&
    r["runs"].every((e) => isEntry(e) && typeof (e as { runId?: unknown }).runId === "string")
  );
}

function cell(row: HTMLTableRowElement, text: string, cls = ""): void {
  const td = row.insertCell();
  td.textContent = text; // nicknames are rendered as text, never as HTML
  if (cls) td.className = cls;
}

function render(r: Results): void {
  el("runs").textContent = String(r.completedRuns);
  el("rescues").textContent = String(r.rescues);
  const body = el<HTMLTableSectionElement>("rows");
  body.replaceChildren();
  r.runs.forEach((run, i) => {
    const row = body.insertRow();
    const [label, survived] = ENDING[run.ending];
    cell(row, String(i + 1));
    cell(row, run.nickname);
    cell(row, label, survived ? "yes" : "no");
    cell(row, run.score.toFixed(1), "num");
    cell(row, fmtT(run.timeMs), "num");
    cell(row, run.runId.slice(0, 8), "id");
  });
}

async function poll(): Promise<void> {
  try {
    const res = await fetch(`${apiBase()}/api/results`);
    const data: unknown = await res.json();
    if (!res.ok || !isResults(data)) throw new Error("bad response");
    render(data);
    el("status").textContent = "";
  } catch {
    el("status").textContent = "Server not reachable – showing last known results.";
  }
  setTimeout(() => void poll(), POLL_MS);
}

void drawQr();
void poll();
