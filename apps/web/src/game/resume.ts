import { isComputerDone, type RunState } from "@jetescape/shared";
import { canContinue, type Snapshot } from "../persistence/snapshot";
import { $ } from "../ui/dom";
import { close, pop } from "../ui/popup";
import { enterRestoredRun } from "./rooms";
import { run } from "./run";

const ROOM_NAMES: Record<RunState["currentRoom"], string> = { intro: "the office", forest: "the forest", pond: "the pond", cave: "the cave" };

/** Short "where you were" line for the dialog. */
export function resumeSummary(state: RunState, content = run.content): string {
  const scored = content.computers.filter((c) => c.stages.length > 0);
  const done = scored.filter((c) => isComputerDone(state, content, c)).length;
  if (state.phase === "ending") return "You already rebooted the system: only your nickname is missing.";
  const open = state.phase === "challenge-active" ? " A challenge is open, and its timer kept running." : "";
  return `You were in ${ROOM_NAMES[state.currentRoom]}, ${done}/${scored.length} computers done.${open}`;
}

const SECONDARY = "background:#141826;color:#e8ecf4;border:1px solid #2a3042;margin-top:8px";

/**
 * Asks whether to continue the stored run or start a new one (the old run is then dropped, not sent).
 * A run from another event can only be replaced by a new game. Returns a function that re-checks
 * the event (call it when a fresh config arrives) as long as the player has not chosen yet.
 */
export function offerResume(snapshot: Snapshot, activeEventId: () => string): () => void {
  let chosen = false;
  const newGame = (): void => {
    chosen = true;
    close();
    run.reset(); // intro: the snapshot is removed
  };
  const render = (): void => {
    if (canContinue(snapshot, activeEventId())) {
      pop(
        "Continue your game?",
        `<p>${resumeSummary(snapshot.state)}</p>
         <button class="go" id="resumeGo">Continue</button>
         <button class="go" id="resumeNew" style="${SECONDARY}">New game</button>`,
      );
      $("resumeGo").onclick = () => {
        chosen = true;
        close();
        run.restore(snapshot.state, snapshot.savedAt);
        enterRestoredRun();
      };
    } else {
      pop(
        "A new event has started",
        `<p>Your unfinished game belongs to an earlier event, so it cannot be continued or count on this leaderboard.</p>
         <button class="go" id="resumeNew">New game</button>`,
      );
    }
    $("resumeNew").onclick = newGame;
  };
  render();
  return () => {
    if (!chosen) render();
  };
}
