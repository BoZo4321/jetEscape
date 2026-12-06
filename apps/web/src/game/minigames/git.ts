import type { ObjectiveAnswer } from "@jetescape/shared";
import { HT, $ } from "../../ui/dom";
import { fin, mgShell, onGo, onSkip, onTest, setGo, type ShellSpec } from "../../ui/minigame";
import { closeFeedback, skipActive, submitObjective } from "../flow";
import { GIT_CMDS, GIT_OBJECTIVES, gitFinished, gitInit, gitRun, type GitState } from "./gitsim";

export function mgGit(c: ShellSpec, next: () => void): void {
  let g: GitState = gitInit();
  let cmds: number[] = [];
  let done = false;
  mgShell(
    c,
    `Tap a command to run it, like typing it in a terminal. Complete the three mission objectives; a ✓ appears when one is done. Wrong commands only print a message. The stage ends when the fix is committed, or when you submit.`,
    `<div class="box"><b>Mission objectives</b><div id="obj"></div></div>
     <div class="term"><div class="th"><code>kodee@rescue:~$</code><span>branch: <b id="brn"></b></span></div><div id="tlog"></div><span class="cur">_</span></div>
     <div class="lbl">Commands (tap to run)</div><div id="cmds">${GIT_CMDS.map(
       ([x], i) => `<button class="cmd" data-i="${i}"><span class="pr">&gt;_</span><span class="cx"><code>${HT(x)}</code></span><span class="ch">›</span></button>`,
     ).join("")}</div>
     <button class="go ghost" id="rst">Start over</button>`,
    "Submit repository",
  );
  const draw = (): void => {
    $("obj").innerHTML = GIT_OBJECTIVES.map(
      (t, i) =>
        `<div class="ob${g.ob[i] ? " on" : ""}${i === 2 && g.fail ? " x" : ""}"><i>${g.ob[i] ? "✓" : i === 2 && g.fail ? "✗" : ""}</i>${t}</div>`,
    ).join("");
    $("brn").textContent = g.br;
    $("tlog").innerHTML = g.log
      .slice(-7)
      .map((l) => `<div class="${l[0] === "$" ? "cm" : /^(fatal|warning)/.test(l) ? "er" : ""}">${HT(l)}</div>`)
      .join("");
    setGo("Submit repository (end stage)", true);
  };
  const submit = (): void => {
    if (done) return;
    done = true;
    // The commands run since the last "Start over"; shared replays them to score each goal.
    const answer: ObjectiveAnswer = { kind: "commands", commands: [...cmds] };
    submitObjective("branch", answer);
    submitObjective("stage", answer);
    submitObjective("commit", answer);
    const k = g.ob.filter(Boolean).length;
    $("cmds")
      .querySelectorAll("button")
      .forEach((b) => (b.disabled = true));
    $("rst").style.display = "none";
    fin(
      k === 3 ? "good" : k ? "part" : "badx",
      `<b>${k}/3 objectives complete.</b> The right order is <code>git switch -c repair</code> (new branch, your changes come along) → <code>git add door.js</code> (stage the file) → <code>git commit -m "Fix door"</code> (save it on repair). <code>git status</code> is always safe to run. The IDE's Git tool window does all of this with a few clicks.`,
      () => {
        closeFeedback();
        next();
      },
      true,
    );
  };
  const exec = (i: number): void => {
    if (done || gitFinished(g)) return;
    gitRun(g, i);
    cmds.push(i);
    draw();
    if (gitFinished(g)) setTimeout(submit, 500);
  };
  draw();
  $("cmds").onclick = (e) => {
    const t = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>("button");
    if (t) exec(Number(t.dataset["i"]));
  };
  $("rst").onclick = () => {
    if (done) return;
    g = gitInit();
    cmds = [];
    draw();
  };
  onGo(submit);
  onTest(() => {
    if (done) return;
    g = gitInit();
    cmds = [];
    [1, 2, 3].forEach(exec);
  });
  onSkip(() => {
    if (done) return;
    done = true;
    skipActive();
    closeFeedback();
    next();
  });
}
