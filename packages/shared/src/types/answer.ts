/**
 * Raw answer the player submitted for one objective. The UI sends only this;
 * correctness is always computed by the shared evaluators (client and server).
 *
 * The union grows with each real minigame (binary, call-stack, regex, ...).
 */
export type ObjectiveAnswer = PlaceholderAnswer;

/** Answer for placeholder challenges until the real minigame exists. */
export interface PlaceholderAnswer {
  kind: "placeholder";
  correct: boolean;
}
