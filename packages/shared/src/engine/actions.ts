import type { ComputerId, ObjectiveAnswer, ObjectiveId } from "../types";

export type GameAction =
  /** Leave the intro and enter the first scored room. */
  | { type: "START" }
  /** Open a computer in the current room. */
  | { type: "OPEN_COMPUTER"; computerId: ComputerId }
  /** Raw answer for one objective of the active challenge; the first one locks it. */
  | { type: "SUBMIT"; objectiveId: ObjectiveId; answer: ObjectiveAnswer }
  /** Skip all open objectives of the active challenge (earns zero). */
  | { type: "SKIP" }
  /** Close feedback: next stage of the same computer, or back to the room. */
  | { type: "CLOSE_FEEDBACK" }
  /** Move to the next room once every computer here is done. */
  | { type: "EXIT_ROOM" }
  /** End of the cave: reveal the ending. */
  | { type: "REBOOT" }
  /** Player entered a nickname on the ending screen (before the deadline). */
  | { type: "SET_NICKNAME"; nickname: string }
  /** Player skipped the nickname, or the deadline passed: automatic "Player NNNNN". */
  | { type: "SKIP_NICKNAME" }
  /**
   * The run was restored from a snapshot saved at `pausedAt` (epoch ms), after the page
   * was reloaded or evicted. Time while the game was closed is not counted – except for an
   * open challenge, whose timer keeps running (closing the game to look up an answer must
   * not pay off).
   */
  | { type: "RESUME"; pausedAt: number };
