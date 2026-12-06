import { determineEnding } from "../endings";
import { evaluateObjective } from "../evaluators";
import { maxScoreUnits, skipObjective, submitObjective, totalScoreUnits } from "../scoring";
import type { RunState } from "../types";
import type { GameAction } from "./actions";
import { segmentMs, stopTimer, type Clock } from "./clock";
import { autoNickname, isNicknameExpired, normalizeNickname } from "../results";
import { DEFAULT_CONTENT, type GameContent } from "./content";
import {
  activeChallenge,
  findComputer,
  firstOpenStage,
  isChallengeDone,
  isComputerDone,
  isComputerUnlocked,
  isFinalRoom,
  isRoomDone,
  nextRoom,
} from "./queries";

export interface EngineEnv {
  clock: Clock;
  /** Uniform random in [0, 1); injected so the reducer stays pure. */
  random: () => number;
  content?: GameContent;
}

/**
 * Pure game reducer. Returns the same state object for any action that is
 * not valid in the current state, so callers can detect a no-op with ===.
 *
 * Ranked timer: runs only while a challenge is active (challenge-active).
 * Starts on OPEN_COMPUTER and on CLOSE_FEEDBACK into the next stage of the
 * final computer; stops when a challenge goes to feedback (SUBMIT / SKIP).
 * Intro, walking, feedback, the ending and nickname entry are never timed.
 */
export function gameReducer(state: RunState, action: GameAction, env: EngineEnv): RunState {
  const content = env.content ?? DEFAULT_CONTENT;
  switch (action.type) {
    case "START": {
      if (state.phase !== "intro") return state;
      const first = nextRoom(content, state.currentRoom);
      if (first === undefined) return state;
      return { ...state, phase: "room-exploration", currentRoom: first };
    }

    case "OPEN_COMPUTER": {
      if (state.phase !== "room-exploration") return state;
      const computer = findComputer(content, action.computerId);
      if (computer === undefined || computer.room !== state.currentRoom) return state;
      if (!isComputerUnlocked(state, content, computer)) return state;
      const stage = firstOpenStage(state, content, computer);
      if (stage === undefined) return state; // no stages, or already done
      return {
        ...state,
        phase: "challenge-active",
        activeComputerId: computer.id,
        activeStage: stage,
        activeStartedAt: env.clock.now(),
      };
    }

    case "SUBMIT": {
      if (state.phase !== "challenge-active") return state;
      const challenge = activeChallenge(state, content);
      const objective = challenge?.objectives.find((o) => o.id === action.objectiveId);
      const current = state.objectiveResults[action.objectiveId];
      if (challenge === undefined || objective === undefined || current?.status !== "pending") return state;
      const correctness = evaluateObjective(challenge, objective.id, action.answer, { runId: state.runId });
      if (correctness === null) return state; // answer does not fit this challenge
      const next: RunState = {
        ...state,
        objectiveResults: {
          ...state.objectiveResults,
          [objective.id]: submitObjective(current, objective.weight, correctness),
        },
        answers: { ...state.answers, [objective.id]: action.answer },
      };
      return isChallengeDone(next, challenge)
        ? { ...stopTimer(next, env.clock.now(), challenge.id), phase: "challenge-feedback" }
        : next;
    }

    case "SKIP": {
      if (state.phase !== "challenge-active") return state;
      const challenge = activeChallenge(state, content);
      if (challenge === undefined) return state;
      const objectiveResults = { ...state.objectiveResults };
      for (const o of challenge.objectives) {
        const r = objectiveResults[o.id];
        if (r !== undefined) objectiveResults[o.id] = skipObjective(r);
      }
      return { ...stopTimer(state, env.clock.now(), challenge.id), objectiveResults, phase: "challenge-feedback" };
    }

    case "CLOSE_FEEDBACK": {
      if (state.phase !== "challenge-feedback" || state.activeComputerId === null) return state;
      const computer = findComputer(content, state.activeComputerId);
      const stage = computer === undefined ? undefined : firstOpenStage(state, content, computer);
      if (stage !== undefined) {
        return { ...state, phase: "challenge-active", activeStage: stage, activeStartedAt: env.clock.now() };
      }
      return { ...state, phase: "room-exploration", activeComputerId: null, activeStage: null };
    }

    case "EXIT_ROOM": {
      if (state.phase !== "room-exploration") return state;
      if (!isRoomDone(state, content, state.currentRoom)) return state;
      const next = nextRoom(content, state.currentRoom);
      if (next === undefined) return state; // final room ends with REBOOT
      return { ...state, currentRoom: next };
    }

    case "REBOOT": {
      if (state.phase !== "room-exploration" || !isFinalRoom(content, state.currentRoom)) return state;
      const allDone = content.computers.every((c) => isComputerDone(state, content, c));
      if (!allDone) return state;
      const ending = determineEnding(
        totalScoreUnits(Object.values(state.objectiveResults)),
        maxScoreUnits(content.challenges),
        state.frozenConfig.endings,
      );
      return { ...state, phase: "ending", completionStatus: "finished", ending, endedAt: env.clock.now() };
    }

    case "SET_NICKNAME": {
      if (state.phase !== "ending" || isNicknameExpired(state, env.clock)) return state;
      const nickname = normalizeNickname(action.nickname);
      if (nickname === null) return state;
      return { ...state, phase: "results", nickname };
    }

    case "SKIP_NICKNAME": {
      if (state.phase !== "ending") return state;
      return { ...state, phase: "results", nickname: autoNickname(env.random) };
    }

    case "RESUME": {
      if (!Number.isFinite(action.pausedAt)) return state;
      // challenge-active: activeStartedAt stays, so the closed time counts for the open challenge.
      // Walking, feedback and the intro are never timed; only the nickname deadline needs a shift.
      if (state.phase !== "ending" || state.endedAt === null) return state;
      const now = env.clock.now();
      const used = segmentMs(state.endedAt, Math.min(action.pausedAt, now));
      return { ...state, endedAt: now - used };
    }
  }
}
