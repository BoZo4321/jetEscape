import { formatScore } from "@jetescape/shared";
import { $ } from "../ui/dom";
import { fmtT } from "../ui/hud";
import { close, pop, setCardTheme } from "../ui/popup";
import { run } from "./run";

const T = {
  hero: ["HERO", "You rescued Kodee and you both escaped!", "  \o/   \(^o^)/\n   |      | |\n  / \     / \\"],
  survivor: ["SURVIVOR", "You escaped, but the void took Kodee.", "   o/        .\n  /|    ( @ )\n  / \    '~'"],
  "system-failure": ["SYSTEM FAILURE", "The black hole swallowed you and Kodee.", "  .  * .\n ( @ @ )\n  '~~~'"],
} as const;

/** Temporary results popup; the full screen with nickname and leaderboard is the next step. */
export function showResults(playAgain: () => void): void {
  const e = run.state.ending ?? "system-failure";
  const [title, line, art] = T[e];
  pop(
    `${title} — ${line}`,
    `<pre>${art}</pre><p><b>${formatScore(run.scoreUnits())}</b> / 100 points · ${fmtT(run.activeMs())} at the terminals</p><button class="go" id="again">Play again</button>`,
  );
  setCardTheme(e === "hero" ? "green" : e === "survivor" ? "cyan" : "red");
  $("again").onclick = () => {
    close();
    playAgain();
  };
}
