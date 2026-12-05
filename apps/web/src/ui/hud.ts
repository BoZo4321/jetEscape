import { $ } from "./dom";

let toastT: ReturnType<typeof setTimeout> | undefined;

export const fmtT = (ms: number): string =>
  `${String((ms / 60000) | 0).padStart(2, "0")}:${String(((ms / 1000) | 0) % 60).padStart(2, "0")}`;

export function setRoomName(text: string): void {
  $("roomName").textContent = text;
}

export function setTimer(ms: number): void {
  $("timer").textContent = fmtT(ms);
}

export function setProgress(text: string): void {
  $("prog").textContent = text;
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
