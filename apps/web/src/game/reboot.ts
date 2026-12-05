import { $ } from "../ui/dom";
import { toast } from "../ui/hud";
import { close, pop, setCardTheme } from "../ui/popup";
import { run } from "./run";

/** SYSTEM READY popup after the final terminal. The ending scene itself is C9. */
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
    toast(e === "hero" ? "System rebooted. The cage opens!" : e === "survivor" ? "The floor collapses under the cage…" : "The system crashes. The ground opens…");
  };
}
