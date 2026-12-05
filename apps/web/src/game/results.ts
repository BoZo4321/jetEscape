import { NICKNAME_MAX_LENGTH, formatScore, isNicknameExpired, nicknameDeadline, systemClock } from "@jetescape/shared";
import { $, HT } from "../ui/dom";
import { fmtT } from "../ui/hud";
import { close, pop, setCardTheme } from "../ui/popup";
import { addLb, getLb, lbUnits, type LbEntry } from "./leaderboard";
import { run } from "./run";

const T = {
  hero: ["HERO", "You rescued Kodee and you both escaped!", "  \\o/   \\(^o^)/\n   |      | |\n  / \\     / \\"],
  survivor: ["SURVIVOR", "You escaped, but the void took Kodee.", "   o/        .\n  /|    ( @ )\n  / \\    '~'"],
  "system-failure": ["SYSTEM FAILURE", "The black hole swallowed you and Kodee.", "  .  * .\n ( @ @ )\n  '~~~'"],
} as const;

const INPUT_STYLE =
  "font:inherit;font-size:16px;padding:10px 12px;border-radius:10px;border:1px solid #2a3042;background:#141826;color:#e8ecf4;min-height:44px";

function lbRows(list: readonly LbEntry[], mine: number): string {
  return list
    .slice(0, 10)
    .map(
      (e, i) =>
        `<li style="display:flex;justify-content:space-between;gap:10px;${i === mine ? "color:#21d789;font-weight:700" : ""}"><span>${HT(e[0])}</span><span><b>${formatScore(lbUnits(e))}</b> <small>${fmtT(e[2])}</small></span></li>`,
    )
    .join("");
}

let timer: ReturnType<typeof setInterval> | null = null;

function stopTimer(): void {
  if (timer !== null) clearInterval(timer);
  timer = null;
}

/** Results screen (prototype ending()): score, time, nickname, top 10, Play again. */
export function showResults(playAgain: () => void): void {
  stopTimer();
  const e = run.state.ending ?? "system-failure";
  const [title, line, art] = T[e];
  const units = run.scoreUnits();
  const ms = run.activeMs();
  pop(
    `${title} — ${line}`,
    `<pre>${art}</pre><p><b>${formatScore(units)}</b> / 100 points · ${fmtT(ms)} at the terminals</p>
     <div class="opts"><input id="nick" maxlength="${NICKNAME_MAX_LENGTH}" placeholder="Your nickname" autocomplete="off" style="${INPUT_STYLE}"></div>
     <button class="go" id="save">Save to leaderboard</button><p class="sm" id="nickT"></p><ol id="lbEnd" style="margin:12px 0 0;padding-left:22px"></ol>`,
  );
  setCardTheme(e === "hero" ? "green" : e === "survivor" ? "cyan" : "red");
  const nick = $<HTMLInputElement>("nick");
  const save = $<HTMLButtonElement>("save");
  const note = $("nickT");
  $("lbEnd").innerHTML = lbRows(getLb(), -1);

  const saved = (): void => {
    stopTimer();
    const name = run.state.nickname ?? "player";
    const { list, rank } = addLb(name, units, ms);
    $("lbEnd").innerHTML = lbRows(list, rank);
    nick.value = name;
    nick.disabled = true;
    note.textContent = rank >= 10 ? `You are #${rank + 1}.` : "";
    save.textContent = "Play again";
    save.onclick = () => {
      close();
      playAgain();
    };
  };

  const tick = (): void => {
    if (run.state.phase !== "ending") return;
    if (isNicknameExpired(run.state, systemClock)) {
      run.dispatch({ type: "SKIP_NICKNAME" });
      saved();
      return;
    }
    const deadline = nicknameDeadline(run.state);
    if (deadline !== null) note.textContent = `Saving automatically in ${Math.ceil((deadline - systemClock.now()) / 1000)} s.`;
  };

  save.onclick = () => {
    const raw = nick.value.trim();
    if (raw === "") run.dispatch({ type: "SKIP_NICKNAME" });
    else if (!run.dispatch({ type: "SET_NICKNAME", nickname: raw })) {
      if (isNicknameExpired(run.state, systemClock)) run.dispatch({ type: "SKIP_NICKNAME" });
      else {
        note.textContent = `Use 1–${NICKNAME_MAX_LENGTH} characters.`;
        return;
      }
    }
    saved();
  };
  nick.onkeydown = (ev) => {
    if (ev.key === "Enter") save.click();
  };

  if (run.state.phase === "ending") {
    tick();
    timer = setInterval(tick, 1000);
  } else {
    nick.disabled = true;
    save.textContent = "Play again";
    save.onclick = () => {
      close();
      playAgain();
    };
  }
  setTimeout(() => nick.focus(), 50);
}
