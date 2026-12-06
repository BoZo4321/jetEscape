import { browserStorage, createSnapshotStore, isResumable, type SnapshotStore } from "../persistence/snapshot";
import { run as defaultRun, type RunStore } from "./run";

/** How often the snapshot is refreshed while a run is going (also saved on every action and when hidden). */
export const HEARTBEAT_MS = 2000;

export const snapshots: SnapshotStore = createSnapshotStore(browserStorage());

/**
 * Keeps the snapshot in step with the run: saved after every change, every couple of seconds
 * and when the page is hidden or closed; removed in the intro and once the results are reached
 * (the finished run then lives in the outbox).
 */
export function startPersistence(run: RunStore = defaultRun, store: SnapshotStore = snapshots, now: () => number = Date.now): () => void {
  // Timers and page events only save a running game. Removing the snapshot happens only after a
  // real change (New game, Play again, results): a fresh page in the intro – e.g. reloaded while
  // the "Continue?" dialog is open – must never delete the run it has not offered yet.
  const save = (): void => {
    if (isResumable(run.state)) store.save(run.state, now());
  };
  const unsubscribe = run.subscribe((state) => {
    if (isResumable(state)) store.save(state, now());
    else store.clear();
  });
  const timer = setInterval(save, HEARTBEAT_MS);
  const onHide = (): void => {
    if (document.visibilityState === "hidden") save();
  };
  if (typeof document !== "undefined") document.addEventListener("visibilitychange", onHide);
  if (typeof window !== "undefined") window.addEventListener("pagehide", save);
  return () => {
    unsubscribe();
    clearInterval(timer);
    if (typeof document !== "undefined") document.removeEventListener("visibilitychange", onHide);
    if (typeof window !== "undefined") window.removeEventListener("pagehide", save);
  };
}
