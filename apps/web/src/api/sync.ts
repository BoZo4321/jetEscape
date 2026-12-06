import { api } from "./client";
import { createOutbox, type FlushOutcome, type Outbox } from "./outbox";

function storage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

export const outbox: Outbox = createOutbox({ storage: storage(), send: (p) => api.postScore(p), now: () => Date.now() });

type Listener = (o: FlushOutcome) => void;
const listeners = new Set<Listener>();
let timer: ReturnType<typeof setTimeout> | null = null;
let started = false;

/** Called for every send attempt (sent / dropped / retry). Returns an unsubscribe function. */
export function onOutboxResult(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Flushes now and keeps a timer for the next backed-off retry. */
export async function flushOutbox(force = false): Promise<FlushOutcome[]> {
  const out = await outbox.flush(force);
  for (const o of out) for (const fn of listeners) fn(o);
  schedule();
  return out;
}

function schedule(): void {
  if (timer !== null) clearTimeout(timer);
  timer = null;
  const at = outbox.nextRetryAt();
  if (at === null) return;
  timer = setTimeout(() => void flushOutbox(), Math.max(0, at - Date.now()));
}

/** App start: send whatever is queued, and again whenever the browser comes back online. */
export function startOutbox(): void {
  if (started) return;
  started = true;
  window.addEventListener("online", () => void flushOutbox(true));
  void flushOutbox(true);
}
