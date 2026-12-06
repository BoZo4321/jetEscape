import {
  BUG_CODE,
  BUG_CORRECT_FIX,
  BUG_FIXES,
  BUG_LINE,
  MERGE_CONFLICTS,
  REGEX_CODES,
  REGEX_CORRECT_RULE,
  REGEX_RULES,
  STACK_ANSWER,
  STACK_CHOICES,
} from "../minigames/data";
import type {
  ChallengeDefinition,
  Computer,
  RoomDefinition,
  RoomId,
} from "../types";

/** Version of the challenge content set; bump when definitions change. */
export const CHALLENGE_VERSION = "0.2.0";

/** Fixed room order, same for every player (brief §1). */
export const ROOM_ORDER: readonly RoomId[] = ["intro", "forest", "pond", "cave"];

/**
 * Scored challenges with weights from brief §6 (still *Proposed*) and the answer key of
 * every objective. Partial credit: floor(weight × correct / total), never rounded up.
 */
export const CHALLENGES: readonly ChallengeDefinition[] = [
  // Forest — 27
  {
    id: "forest-quiz",
    type: "quiz",
    room: "forest",
    objectives: [{ id: "forest-quiz", weight: 5, key: { kind: "choice", options: 4, correct: 1 } }],
  },
  {
    id: "forest-binary",
    type: "binary",
    room: "forest",
    objectives: [{ id: "forest-binary", weight: 12, key: { kind: "digits" } }],
  },
  {
    id: "forest-call-stack",
    type: "call-stack",
    room: "forest",
    objectives: [{ id: "forest-call-stack", weight: 10, key: { kind: "frames", choices: STACK_CHOICES, answer: STACK_ANSWER } }],
  },

  // Pond — 30
  {
    id: "pond-quiz",
    type: "quiz",
    room: "pond",
    objectives: [{ id: "pond-quiz", weight: 5, key: { kind: "choice", options: 4, correct: 1 } }],
  },
  {
    id: "pond-regex",
    type: "regex",
    room: "pond",
    objectives: [
      { id: "pond-regex.classification", weight: 6, key: { kind: "verdicts", expected: REGEX_CODES.map(([, v]) => v === 1) } },
      { id: "pond-regex.pattern", weight: 6, key: { kind: "choice", options: REGEX_RULES.length, correct: REGEX_CORRECT_RULE } },
    ],
  },
  {
    id: "pond-merge",
    type: "merge",
    room: "pond",
    objectives: [{ id: "pond-merge", weight: 13, key: { kind: "sides", correct: MERGE_CONFLICTS.map((c) => c[4]) } }],
  },

  // Cave — 43
  {
    id: "cave-quiz",
    type: "quiz",
    room: "cave",
    objectives: [{ id: "cave-quiz", weight: 5, key: { kind: "choice", options: 4, correct: 1 } }],
  },
  {
    id: "cave-bug-fix",
    type: "bug-fix",
    room: "cave",
    objectives: [
      { id: "cave-bug-fix.locate", weight: 5, key: { kind: "line", lines: BUG_CODE.length, correct: BUG_LINE } },
      { id: "cave-bug-fix.fix", weight: 8, key: { kind: "choice", options: BUG_FIXES.length, correct: BUG_CORRECT_FIX } },
    ],
  },
  {
    id: "cave-git-rescue",
    type: "git-rescue",
    room: "cave",
    objectives: [
      { id: "cave-git-rescue.branch", weight: 5, key: { kind: "commands", goal: "branch" } },
      { id: "cave-git-rescue.stage", weight: 5, key: { kind: "commands", goal: "stage" } },
      { id: "cave-git-rescue.commit", weight: 5, key: { kind: "commands", goal: "commit" } },
    ],
  },
  {
    id: "cave-kotlin-quiz",
    type: "kotlin-quiz",
    room: "cave",
    objectives: [{ id: "cave-kotlin-quiz", weight: 10, key: { kind: "choice", options: 4, correct: 1 } }],
  },
];

export const COMPUTERS: readonly Computer[] = [
  // Intro: info / tutorial terminal, not scored.
  { id: "intro-info", room: "intro", slot: 1, stages: [], unlockAfter: [] },

  { id: "forest-1", room: "forest", slot: 1, stages: ["forest-quiz"], unlockAfter: [] },
  { id: "forest-2", room: "forest", slot: 2, stages: ["forest-binary"], unlockAfter: [] },
  { id: "forest-3", room: "forest", slot: 3, stages: ["forest-call-stack"], unlockAfter: [] },

  { id: "pond-1", room: "pond", slot: 1, stages: ["pond-quiz"], unlockAfter: [] },
  { id: "pond-2", room: "pond", slot: 2, stages: ["pond-regex"], unlockAfter: [] },
  { id: "pond-3", room: "pond", slot: 3, stages: ["pond-merge"], unlockAfter: [] },

  { id: "cave-1", room: "cave", slot: 1, stages: ["cave-quiz"], unlockAfter: [] },
  { id: "cave-2", room: "cave", slot: 2, stages: ["cave-bug-fix"], unlockAfter: [] },
  // Final computer: Git Rescue, then the Kotlin question (last scored task).
  {
    id: "cave-3",
    room: "cave",
    slot: 3,
    stages: ["cave-git-rescue", "cave-kotlin-quiz"],
    unlockAfter: ["cave-1", "cave-2"],
  },
];

export const ROOMS: readonly RoomDefinition[] = ROOM_ORDER.map((id) => ({
  id,
  computers: COMPUTERS.filter((c) => c.room === id).map((c) => c.id),
}));
