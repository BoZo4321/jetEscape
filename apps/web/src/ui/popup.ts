import { $ } from "./dom";

export type CardTheme = "green" | "cyan" | "red" | "rose";
export type KeyHandler = (e: KeyboardEvent) => void;

let keyFn: KeyHandler | null = null;
let listening = false;

function card(): HTMLElement {
  const c = $("pop").querySelector<HTMLElement>(".card");
  if (!c) throw new Error("Missing .card");
  return c;
}

function listen(): void {
  if (listening) return;
  listening = true;
  document.addEventListener("keydown", (e) => {
    const active = document.activeElement;
    if (keyFn && isOpen() && !(active && /INPUT|TEXTAREA/.test(active.tagName))) keyFn(e);
  });
}

export function isOpen(): boolean {
  return $("pop").classList.contains("on");
}

export function pop(title: string, html: string): void {
  listen();
  keyFn = null;
  card().className = "card";
  $("popT").textContent = title;
  $("popB").innerHTML = html;
  $("pop").classList.add("on");
}

export function close(): void {
  keyFn = null;
  $("pop").classList.remove("on");
}

export function setCardTheme(th: CardTheme): void {
  const c = card();
  c.className = "card mg th-" + th;
  c.scrollTop = 0;
}

export function setKeyHandler(fn: KeyHandler | null): void {
  keyFn = fn;
}
