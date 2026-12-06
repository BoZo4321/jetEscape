import type { MergeSide } from "../minigames/data";

/**
 * Raw answer the player submitted for one objective: what was actually chosen,
 * never whether it was right. Correctness and points are always computed by the
 * shared evaluators (on the phone and again on the server).
 */
export type ObjectiveAnswer =
  | ChoiceAnswer
  | DigitsAnswer
  | FramesAnswer
  | VerdictsAnswer
  | SidesAnswer
  | LineAnswer
  | CommandsAnswer;

/** Index of the picked option: quizzes, Kotlin, regex rule, bug fix. */
export interface ChoiceAnswer {
  kind: "choice";
  choice: number;
}

/** Binary Lock: the four entered digits, e.g. "2026". */
export interface DigitsAnswer {
  kind: "digits";
  digits: string;
}

/** Call Stack: placed frame names, bottom -> top. */
export interface FramesAnswer {
  kind: "frames";
  frames: string[];
}

/** Regex classification: ALLOW (true) / BLOCK (false) per sample code. */
export interface VerdictsAnswer {
  kind: "verdicts";
  allow: boolean[];
}

/** Merge Conflict: kept side per conflict block. */
export interface SidesAnswer {
  kind: "sides";
  sides: MergeSide[];
}

/** Find & Fix Bug: 0-based index of the line marked as faulty. */
export interface LineAnswer {
  kind: "line";
  line: number;
}

/** Git Rescue: indices of the commands run (since the last "Start over"). */
export interface CommandsAnswer {
  kind: "commands";
  commands: number[];
}
