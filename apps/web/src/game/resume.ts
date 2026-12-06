import { isComputerDone, type RunState } from "@jetescape/shared";
import type { Snapshot } from "../persistence/snapshot";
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

/** Asks whether to continue the stored run or start a new one (the old run is then dropped, not sent). */
export function offerResume(snapshot: Snapshot): void {
  pop(
    "Continue your game?",
    `<p>${resumeSummary(snapshot.state)}</p>
     <button class="go" id="resumeGo">Continue</button>
     <button class="go" id="resumeNew" style="background:#141826;color:#e8ecf4;border:1px solid #2a3042;margin-top:8px">New game</button>`,
  );
  $("resumeGo").onclick = () => {
    close();
    run.restore(snapshot.state, snapshot.savedAt);
    enterRestoredRun();
  };
  $("resumeNew").onclick = () => {
    close();
    run.reset(); // intro: the snapshot is removed
  };
}
