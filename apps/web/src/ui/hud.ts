import { $ } from "./dom";

let toastT: ReturnType<typeof setTimeout> | undefined;
const shown = new Map<string, string>();

function text(id: string, s: string): void {
  if (shown.get(id) === s) return;
  shown.set(id, s);
  $(id).textContent = s;
}

export const fmtT = (ms: number): string =>
  `${String((ms / 60000) | 0).padStart(2, "0")}:${String(((ms / 1000) | 0) % 60).padStart(2, "0")}`;

export function setRoomName(s: string): void {
  text("roomName", s);
}

export function setTimer(ms: number): void {
  text("timer", fmtT(ms));
}

export function setProgress(s: string): void {
  text("prog", s);
}

export function toast(s: string): void {
  const t = $("toast");
  t.textContent = s;
  t.classList.add("on");
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove("on"), 2200);
}

function roomButtons(): HTMLButtonElement[] {
  return Array.from(document.querySelectorAll<HTMLButtonElement>("[data-room]"));
}

export function setActiveRoom(i: number): void {
  for (const b of roomButtons()) b.setAttribute("aria-pressed", String(Number(b.dataset["room"]) === i));
}

export function onRoomButton(cb: (i: number) => void): void {
  for (const b of roomButtons()) b.onclick = () => cb(Number(b.dataset["room"]));
}
