import { formatScore } from "@jetescape/shared";
import { api } from "../api/client";
import type { BoothSnapshot, LeaderboardEntry } from "../api/types";
import { $, HT } from "../ui/dom";
import { fmtT } from "../ui/hud";
import { createPoller, entryKey, newKeys, statusAfter, updateFresh, type BoothStatus } from "./poll";

const ENDING: Record<LeaderboardEntry["ending"], [string, string]> = {
  hero: ["RESCUED", "e-hero"],
  survivor: ["SURVIVED", "e-surv"],
  "system-failure": ["FAILED", "e-fail"],
};

let last: BoothSnapshot | null = null;
let lastOk: number | null = null;
let status: BoothStatus = { kind: "connecting" };
let fresh = new Map<string, number>();
let expiry: ReturnType<typeof setTimeout> | null = null;

const clock = (ms: number): string => new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
const units = (points: number): number => Math.round(points * 1000);

function statusText(): [string, string] {
  switch (status.kind) {
    case "connecting":
      return ["Connecting…", "st-wait"];
    case "live":
      return [`live · updated ${clock(status.at)}`, "st-live"];
    case "stale":
      return [`stale · last update ${clock(status.at)}`, "st-stale"];
    case "offline":
      return ["offline · retrying", "st-stale"];
  }
}

function render(): void {
  const now = Date.now();
  const [txt, cls] = statusText();
  const st = $("bvStatus");
  st.textContent = txt;
  st.className = "bv-status " + cls;
  $("bvRuns").textContent = last ? String(last.completedRuns) : "–";
  $("bvRescues").textContent = last ? String(last.rescues) : "–";
  const rows = last?.leaderboard.slice(0, 10) ?? [];
  $("bvList").innerHTML = rows.length
    ? rows
        .map((e, i) => {
          const [label, ec] = ENDING[e.ending];
          const isNew = (fresh.get(entryKey(e)) ?? 0) > now;
          return `<li class="${isNew ? "new" : ""}"><span class="rk">${i + 1}</span><span class="nm">${HT(e.nickname)}</span><span class="en ${ec}">${label}</span><b class="sc">${formatScore(units(e.score))}</b><span class="tm">${fmtT(e.timeMs)}</span></li>`;
        })
        .join("")
    : `<li class="empty">${last ? "No runs yet. Be the first to rescue Kodee!" : ""}</li>`;
  if (expiry !== null) clearTimeout(expiry);
  expiry = null;
  const next = Math.min(...[...fresh.values()].filter((t) => t > now));
  if (Number.isFinite(next)) expiry = setTimeout(render, next - now + 20);
}

const poller = createPoller<BoothSnapshot>({
  fetch: () => api.getBooth(),
  onResult: (ok, data) => {
    const now = Date.now();
    if (ok && data) {
      fresh = updateFresh(fresh, newKeys(last?.leaderboard ?? null, data.leaderboard), now);
      last = data;
      lastOk = now;
    }
    status = statusAfter(ok, now, lastOk);
    render();
  },
  setTimer: (fn, ms) => setTimeout(fn, ms),
  clearTimer: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
});

function isOpen(): boolean {
  return !$("boothv").hidden;
}

export function openBooth(): void {
  const el = $("boothv");
  el.hidden = false;
  $("boothBtn").setAttribute("aria-pressed", "true");
  if (!last) status = { kind: "connecting" };
  render();
  poller.start();
  $("bvClose").focus();
}

export function closeBooth(): void {
  $("boothv").hidden = true;
  $("boothBtn").setAttribute("aria-pressed", "false");
  poller.stop();
  if (expiry !== null) clearTimeout(expiry);
  expiry = null;
}

export function initBooth(): void {
  $("boothBtn").onclick = () => (isOpen() ? closeBooth() : openBooth());
  $("bvClose").onclick = closeBooth;
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && isOpen()) closeBooth();
  });
}
