import type { ChallengeId } from "./challenge";

/** Fixed room order for every player: intro -> forest -> pond -> cave (brief §1). */
export type RoomId = "intro" | "forest" | "pond" | "cave";

export type ComputerId = string;

/** A terminal in a room. Each scored room has three (slots 1–3). */
export interface Computer {
  id: ComputerId;
  room: RoomId;
  slot: 1 | 2 | 3;
  /**
   * Challenges played on this computer, in order.
   * Usually one; the final cave computer has two stages
   * (Git Rescue, then the Kotlin question). The intro info
   * terminal has no scored stages.
   */
  stages: readonly ChallengeId[];
  /** Computers that must be completed or skipped before this one unlocks. */
  unlockAfter: readonly ComputerId[];
}

export interface RoomDefinition {
  id: RoomId;
  computers: readonly ComputerId[];
}
