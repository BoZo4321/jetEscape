import type { Correctness } from "../scoring";
import type { ComputerId, ObjectiveId } from "../types";

export type GameAction =
  /** Leave the intro and enter the first scored room. */
  | { type: "START" }
  /** Open a computer in the current room. */
  | { type: "OPEN_COMPUTER"; computerId: ComputerId }
  /** First answer for one objective of the active challenge; locks it. */
  | { type: "SUBMIT"; objectiveId: ObjectiveId; correctness: Correctness }
  /** Skip all open objectives of the active challenge (earns zero). */
  | { type: "SKIP" }
  /** Close feedback: next stage of the same computer, or back to the room. */
  | { type: "CLOSE_FEEDBACK" }
  /** Move to the next room once every computer here is done. */
  | { type: "EXIT_ROOM" }
  /** End of the cave: reveal the ending. */
  | { type: "REBOOT" };
