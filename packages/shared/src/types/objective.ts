/** Stable ID of one scored objective (e.g. regex classification vs. regex pattern). */
export type ObjectiveId = string;

/**
 * pending – not yet submitted or skipped
 * locked  – first submission recorded; score is final
 * skipped – explicitly skipped; earns zero
 */
export type ObjectiveStatus = "pending" | "locked" | "skipped";

export interface ObjectiveResult {
  objectiveId: ObjectiveId;
  status: ObjectiveStatus;
  /**
   * Earned score in integer units (see scoring/units.ts: 1 point = 1000 units).
   * 0 while pending or skipped.
   */
  scoreUnits: number;
  /** Whether a hint was used before submission (earns a configurable share). */
  hintUsed: boolean;
}
