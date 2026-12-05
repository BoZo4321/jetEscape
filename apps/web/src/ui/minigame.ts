import { TEST } from "../game/config";
import { $ } from "./dom";
import { pop, setCardTheme, setKeyHandler, type CardTheme } from "./popup";

export type FeedbackKind = "good" | "part" | "badx";

export interface ShellSpec {
  sys: string;
  th: CardTheme;
}

export function mgShell(c: ShellSpec, how: string, inner: string, goLabel: string | null, extra = ""): void {
  pop(
    c.sys,
    `${how ? `<div class="how"><b class="ht">How it works</b>${how}</div>` : ""}<div id="mgB">${inner}</div>${goLabel !== null ? `<button class="go" id="mgGo" disabled>${goLabel}</button>` : ""}${extra || ""}
    <div class="mgrow">${TEST ? '<button class="lnk" id="mgTest">Test: fill answer</button>' : "<span></span>"}<button class="lnk" id="mgSkip">Skip (0 pts)</button></div><div class="exp" id="exp"></div>`,
  );
  setCardTheme(c.th);
}

function maybe<T extends HTMLElement = HTMLElement>(id: string): T | null {
  return document.getElementById(id) as T | null;
}

export function setGo(label: string, on: boolean): void {
  const b = maybe<HTMLButtonElement>("mgGo");
  if (!b) return;
  b.textContent = label;
  b.disabled = !on;
}

export function onGo(fn: () => void): void {
  const b = maybe("mgGo");
  if (b) b.onclick = fn;
}

export function onSkip(fn: () => void): void {
  $("mgSkip").onclick = fn;
}

export function onTest(fn: () => void): void {
  const b = maybe("mgTest");
  if (TEST && b) b.onclick = fn;
}

export function hideCtl(): void {
  for (const id of ["mgGo", "mgSkip", "mgTest", "hintBtn"]) {
    const b = maybe(id);
    if (b) b.style.display = "none";
  }
}

export function fin(kind: FeedbackKind, msg: string, onContinue: () => void, nextStage = false): void {
  hideCtl();
  setKeyHandler(null);
  const e = $("exp");
  e.style.display = "block";
  e.className = "exp " + kind;
  e.innerHTML = `${msg}<button class="go" id="mgCont">${nextStage ? "Next stage →" : "Continue"}</button>`;
  $("mgCont").onclick = onContinue;
  setTimeout(() => e.scrollIntoView({ block: "nearest", behavior: "smooth" }), 30);
}
