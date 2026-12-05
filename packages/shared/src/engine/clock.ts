import type { RunState } from "../types";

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

/** Closes the running timer segment, if any, and adds it to the total. */
export function stopTimer(state: RunState, now: number): RunState {
  if (state.activeStartedAt === null) return state;
  return {
    ...state,
    accumulatedTimeMs: state.accumulatedTimeMs + segmentMs(state.activeStartedAt, now),
    activeStartedAt: null,
  };
}

/** Ranked active time so far, including a running segment. */
export function activeTimeMs(state: RunState, clock: Clock): number {
  return state.activeStartedAt === null
    ? state.accumulatedTimeMs
    : state.accumulatedTimeMs + segmentMs(state.activeStartedAt, clock.now());
}
