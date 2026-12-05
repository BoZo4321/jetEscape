import type { ObjectiveId } from "./objective";
import type { RoomId } from "./room";

/** All challenge kinds from the shared challenge contract (brief §9). */
export type ChallengeType =
  | "quiz"
  | "binary"
  | "call-stack"
  | "regex"
  | "merge"
  | "bug-fix"
  | "git-rescue"
  | "kotlin-quiz";

/** Stable ID of a versioned challenge definition. */
export type ChallengeId = string;

/** One separately locked, separately scored part of a challenge. */
export interface ObjectiveDefinition {
  id: ObjectiveId;
  /** Maximum points for this objective (brief §6). */
  weight: number;
}

export interface ChallengeDefinition {
  id: ChallengeId;
  type: ChallengeType;
  room: RoomId;
  objectives: readonly ObjectiveDefinition[];
  /**
   * true while the real minigame content is not implemented yet:
   * every objective is answered simply as correct / incorrect.
   */
  placeholder: boolean;
}
