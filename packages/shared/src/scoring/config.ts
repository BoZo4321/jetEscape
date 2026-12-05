export interface ScoringConfig {
  /**
   * Share of the otherwise earned score kept when a hint was used, in whole
   * percent (0–100). Brief §6 proposes 50.
   */
  hintPercent: number;
}

export const DEFAULT_SCORING_CONFIG: ScoringConfig = { hintPercent: 50 };
