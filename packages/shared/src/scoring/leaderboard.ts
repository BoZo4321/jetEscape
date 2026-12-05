export interface RankedRun {
  id: string;
  scoreUnits: number;
  /** Active (ranked) time in ms. */
  timeMs: number;
  /** Epoch ms when the result was submitted. */
  submittedAt: number;
}

/**
 * Leaderboard order: higher score first, then shorter time, then earlier
 * submission. Final tie-break by id keeps the order deterministic.
 * Use with Array.prototype.sort.
 */
export function compareRuns(a: RankedRun, b: RankedRun): number {
  return (
    b.scoreUnits - a.scoreUnits ||
    a.timeMs - b.timeMs ||
    a.submittedAt - b.submittedAt ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );
}
