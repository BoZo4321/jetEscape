import type { MergeSide } from "../minigames/data";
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

/**
 * What the evaluator checks a raw answer against. `kind` matches the answer kind
 * the objective accepts; any other answer is rejected.
 */
export type ObjectiveKey =
  /** One of `options` choices; all or nothing. */
  | { kind: "choice"; options: number; correct: number }
  /** Four digits equal to binaryCode(runId); all or nothing. */
  | { kind: "digits" }
  /** One point share per slot holding the right frame; frames unique and from `choices`. */
  | { kind: "frames"; choices: readonly string[]; answer: readonly string[] }
  /** One point share per correctly classified sample. */
  | { kind: "verdicts"; expected: readonly boolean[] }
  /** One point share per correctly resolved conflict block. */
  | { kind: "sides"; correct: readonly MergeSide[] }
  /** One of `lines` lines; all or nothing. */
  | { kind: "line"; lines: number; correct: number }
  /** Replayed in the Git simulator; all or nothing for this goal. */
  | { kind: "commands"; goal: "branch" | "stage" | "commit" };

/** One separately locked, separately scored part of a challenge. */
export interface ObjectiveDefinition {
  id: ObjectiveId;
  /** Maximum points for this objective (brief §6). */
  weight: number;
  key: ObjectiveKey;
}

export interface ChallengeDefinition {
  id: ChallengeId;
  type: ChallengeType;
  room: RoomId;
  objectives: readonly ObjectiveDefinition[];
}
