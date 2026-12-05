import type { ChallengeDefinition, Computer, ComputerId, RoomId, RunState } from "../types";
import type { GameContent } from "./content";

export function findComputer(content: GameContent, id: ComputerId): Computer | undefined {
  return content.computers.find((c) => c.id === id);
}

export function findChallenge(content: GameContent, id: string): ChallengeDefinition | undefined {
  return content.challenges.find((c) => c.id === id);
}

/** All objectives of the challenge are locked or skipped. */
export function isChallengeDone(state: RunState, challenge: ChallengeDefinition): boolean {
  return challenge.objectives.every((o) => {
    const status = state.objectiveResults[o.id]?.status;
    return status === "locked" || status === "skipped";
  });
}

/** Every stage of the computer is done. A computer without stages counts as done. */
export function isComputerDone(state: RunState, content: GameContent, computer: Computer): boolean {
  return computer.stages.every((id) => {
    const challenge = findChallenge(content, id);
    return challenge !== undefined && isChallengeDone(state, challenge);
  });
}

/** All computers listed in unlockAfter are done. */
export function isComputerUnlocked(state: RunState, content: GameContent, computer: Computer): boolean {
  return computer.unlockAfter.every((id) => {
    const dep = findComputer(content, id);
    return dep !== undefined && isComputerDone(state, content, dep);
  });
}

export function isRoomDone(state: RunState, content: GameContent, room: RoomId): boolean {
  return content.computers
    .filter((c) => c.room === room)
    .every((c) => isComputerDone(state, content, c));
}

export function nextRoom(content: GameContent, room: RoomId): RoomId | undefined {
  const i = content.roomOrder.indexOf(room);
  return i === -1 ? undefined : content.roomOrder[i + 1];
}

export function isFinalRoom(content: GameContent, room: RoomId): boolean {
  return content.roomOrder[content.roomOrder.length - 1] === room;
}

/** Challenge of the currently active stage, if a computer is open. */
export function activeChallenge(state: RunState, content: GameContent): ChallengeDefinition | undefined {
  if (state.activeComputerId === null || state.activeStage === null) return undefined;
  const computer = findComputer(content, state.activeComputerId);
  const id = computer?.stages[state.activeStage];
  return id === undefined ? undefined : findChallenge(content, id);
}

/** First stage of the computer that still has open objectives. */
export function firstOpenStage(state: RunState, content: GameContent, computer: Computer): number | undefined {
  const i = computer.stages.findIndex((id) => {
    const challenge = findChallenge(content, id);
    return challenge !== undefined && !isChallengeDone(state, challenge);
  });
  return i === -1 ? undefined : i;
}
