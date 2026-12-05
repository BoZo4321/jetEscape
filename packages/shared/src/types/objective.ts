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
   * Earned points (0 while pending or skipped).
   * Canonical score representation (rational vs. fixed integer units)
   * is still open (brief §10), so this is a plain number for now.
   */
  points: number;
  /** Whether a hint was used (proposed policy: 50% of earned points). */
  hintUsed: boolean;
}
