import { NICKNAME_MAX_LENGTH, buildResultPayload, formatScore, isNicknameExpired, nicknameDeadline, systemClock } from "@jetescape/shared";
import { api } from "../api/client";
import { LOCAL_EVENT } from "../api/config";
import { flushOutbox, outbox } from "../api/sync";
import type { LeaderboardEntry, ScoreResponse } from "../api/types";
import { leaderboardUrl } from "../board/board";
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

const SECONDARY_STYLE = "background:#141826;color:#e8ecf4;border:1px solid #2a3042;margin-top:8px";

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

const fromApi = (list: readonly LeaderboardEntry[]): LbEntry[] => list.map((e) => [e.nickname, e.score, e.timeMs]);

/** Sends the finished run through the outbox; resolves with the server response, "rejected", or null (offline / still queued). */
async function submitRun(): Promise<ScoreResponse | "rejected" | null> {
  const payload = buildResultPayload(run.state);
  if (!payload) return null;
  outbox.enqueue(payload);
  for (let attempt = 0; attempt < 2; attempt++) {
    // A flush already running (e.g. from app start) may not include this run yet: try once more.
    const mine = (await flushOutbox(true)).find((o) => o.runId === payload.runId);
    if (mine?.status === "sent") return mine.response;
    if (mine?.status === "dropped") return "rejected";
    if (mine?.status === "retry") return null;
  }
  return null;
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
     <button class="go" id="save">Save to leaderboard</button><button class="go" id="seeLb" style="${SECONDARY_STYLE}" hidden>See the leaderboard</button><p class="sm" id="nickT"></p><p class="sm" id="lbTag"></p><ol id="lbEnd" style="margin:12px 0 0;padding-left:22px"></ol>`,
  );
  setCardTheme(e === "hero" ? "green" : e === "survivor" ? "cyan" : "red");
  const nick = $<HTMLInputElement>("nick");
  const save = $<HTMLButtonElement>("save");
  const note = $("nickT");
  const tag = $("lbTag");
  let shown = false;
  const showLocal = (list: readonly LbEntry[], mine: number, label: string): void => {
    $("lbEnd").innerHTML = lbRows(list, mine);
    tag.textContent = label;
  };
  showLocal(getLb(), -1, "");
  void api.getLeaderboard(10).then(
    (list) => {
      if (!shown) showLocal(fromApi(list), -1, "");
    },
    () => {
      if (!shown) tag.textContent = "offline";
    },
  );

  const playAgainButton = (): void => {
    save.disabled = false;
    save.textContent = "Play again";
    save.onclick = () => {
      close();
      playAgain();
    };
  };

  /** Only once the server has the run: the page lists stored results and highlights this one. */
  const showLeaderboardLink = (storedName: string): void => {
    const see = $<HTMLButtonElement>("seeLb");
    see.hidden = false;
    see.onclick = () => location.assign(leaderboardUrl(storedName));
  };

  const saved = (): void => {
    stopTimer();
    shown = true;
    const name = run.state.nickname ?? "player";
    const local = addLb(name, units, ms);
    nick.value = name;
    nick.disabled = true;
    const offline = (label: string): void => {
      showLocal(local.list, local.rank, label);
      note.textContent = local.rank >= 10 ? `You are #${local.rank + 1}.` : "";
      playAgainButton();
    };
    if (run.scoreOverridden()) return offline("test run · not sent");
    if (run.state.eventId === LOCAL_EVENT) return offline("offline · saved on this phone only");
    save.disabled = true;
    save.textContent = "Saving…";
    void submitRun().then(async (res) => {
      if (res === null) return offline("offline · will be sent when back online");
      if (res === "rejected") return offline("offline · the server did not accept this run");
      const rank = res.rank;
      if (res.nickname) nick.value = res.nickname; // "Ana 2" when the name was taken
      showLeaderboardLink(res.nickname ?? name);
      try {
        showLocal(fromApi(await api.getLeaderboard(10)), rank <= 10 ? rank - 1 : -1, "");
        note.textContent = rank > 10 ? `You are #${rank}.` : "";
        playAgainButton();
      } catch {
        offline("offline");
      }
    });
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
