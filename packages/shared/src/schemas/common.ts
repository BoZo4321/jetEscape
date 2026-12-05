import { z } from "zod";

/** Compile-time guards that a Zod schema and its hand-written TS type stay in sync. */
export type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
export type Assert<T extends true> = T;

export const nonNegativeInt = z.number().int().nonnegative();
export const epochMs = z.number().int().nonnegative();

export const RoomIdSchema = z.enum(["intro", "forest", "pond", "cave"]);

export const PlaceholderAnswerSchema = z.object({
  kind: z.literal("placeholder"),
  correct: z.boolean(),
});

/** Grows with ObjectiveAnswer: one member per real minigame answer. */
export const ObjectiveAnswerSchema = z.discriminatedUnion("kind", [PlaceholderAnswerSchema]);
