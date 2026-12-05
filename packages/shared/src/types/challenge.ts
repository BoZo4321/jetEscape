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
