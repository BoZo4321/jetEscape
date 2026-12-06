import { $ } from "../ui/dom";
import { toast } from "../ui/hud";
import { close, pop, setCardTheme } from "../ui/popup";
import { startEnding } from "./ending";
import { run } from "./run";

/** SYSTEM READY popup after the final terminal; REBOOT starts the ending scene. */
export function rebootPrompt(): void {
  pop(
    "SYSTEM READY",
    `<p>Every module has been processed. Rebooting reveals what your repairs did to Kodee's cage.</p><button class="go" id="reboot">REBOOT SYSTEM</button>`,
  );
  setCardTheme("red");
  $("reboot").onclick = () => {
    close();
    if (!run.dispatch({ type: "REBOOT" })) {
      toast("Reboot needs every computer in every room done or skipped.");
      return;
    }
    const e = run.state.ending;
    if (e) startEnding(e, performance.now() / 1000);
  };
}
