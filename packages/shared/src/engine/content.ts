import { CHALLENGES, CHALLENGE_VERSION, COMPUTERS, ROOM_ORDER } from "../challenges";
import { DEFAULT_ENDING_CONFIG } from "../endings";
import type { ChallengeDefinition, Computer, GameConfig, RoomId } from "../types";

/** Everything the engine needs to know about the game map and challenges. */
export interface GameContent {
  version: string;
  roomOrder: readonly RoomId[];
  computers: readonly Computer[];
  challenges: readonly ChallengeDefinition[];
}

export const DEFAULT_CONTENT: GameContent = {
  version: CHALLENGE_VERSION,
  roomOrder: ROOM_ORDER,
  computers: COMPUTERS,
  challenges: CHALLENGES,
};

export const DEFAULT_GAME_CONFIG: GameConfig = {
  endings: DEFAULT_ENDING_CONFIG,
  nicknameTimeoutMs: 60_000,
};
