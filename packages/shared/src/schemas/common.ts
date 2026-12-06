import { z } from "zod";

/** Compile-time guards that a Zod schema and its hand-written TS type stay in sync. */
export type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
export type Assert<T extends true> = T;

export const nonNegativeInt = z.number().int().nonnegative();
export const epochMs = z.number().int().nonnegative();

export const RoomIdSchema = z.enum(["intro", "forest", "pond", "cave"]);

/** Guards against oversized lists; the evaluators check exact lengths per objective. */
const MAX_ITEMS = 100;
const index = z.number().int().nonnegative();

/** Raw answers: what the player chose. Correctness is decided by the shared evaluators. */
export const ObjectiveAnswerSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("choice"), choice: index }),
  z.object({ kind: z.literal("digits"), digits: z.string().regex(/^[0-9]{4}$/) }),
  z.object({ kind: z.literal("frames"), frames: z.array(z.string().max(64)).max(MAX_ITEMS) }),
  z.object({ kind: z.literal("verdicts"), allow: z.array(z.boolean()).max(MAX_ITEMS) }),
  z.object({ kind: z.literal("sides"), sides: z.array(z.enum(["yours", "incoming"])).max(MAX_ITEMS) }),
  z.object({ kind: z.literal("line"), line: index }),
  z.object({ kind: z.literal("commands"), commands: z.array(index).max(MAX_ITEMS) }),
]);
