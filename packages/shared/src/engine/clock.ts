import type { ChallengeId, RunState } from "../types";

/**
 * Time source injected into the engine. Must return epoch milliseconds
 * (Date.now() semantics) so persisted anchors survive page reloads.
 * Tests pass a fake clock.
 */
export interface Clock {
  now(): number;
}

export const systemClock: Clock = { now: () => Date.now() };

/** Elapsed ms of a running segment; negative deltas (clock went back) count as 0. */
export function segmentMs(startedAt: number, now: number): number {
  return Math.max(0, now - startedAt);
}

/** Closes the running timer segment, if any, and adds it to the total and to the challenge. */
export function stopTimer(state: RunState, now: number, challengeId: ChallengeId): RunState {
  if (state.activeStartedAt === null) return state;
  const ms = segmentMs(state.activeStartedAt, now);
  return {
    ...state,
    accumulatedTimeMs: state.accumulatedTimeMs + ms,
    challengeTimeMs: { ...state.challengeTimeMs, [challengeId]: (state.challengeTimeMs[challengeId] ?? 0) + ms },
    activeStartedAt: null,
  };
}

/** Ranked active time so far, including a running segment. */
export function activeTimeMs(state: RunState, clock: Clock): number {
  return state.activeStartedAt === null
    ? state.accumulatedTimeMs
    : state.accumulatedTimeMs + segmentMs(state.activeStartedAt, clock.now());
}
