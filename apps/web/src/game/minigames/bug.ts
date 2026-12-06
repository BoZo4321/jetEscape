import { BUG_CODE, BUG_CORRECT_FIX, BUG_FIXES, BUG_LINE } from "@jetescape/shared";
import { HT, $ } from "../../ui/dom";
import { toast } from "../../ui/hud";
import { fin, mgShell, onGo, onSkip, onTest, setGo, type ShellSpec } from "../../ui/minigame";
import { close } from "../../ui/popup";
import { closeFeedback, lockedAnswer, skipActive, submitObjective } from "../flow";

export { BUG_CODE, BUG_CORRECT_FIX, BUG_FIXES, BUG_LINE };

export function mgBug(c: ShellSpec): void {
  let line: number | null = null;
  let fix: number | null = null;
  let step: 1 | 2 = 1;
  let locOk = false;
  let locked = false;
  // Restored run: the line was already locked before the reload, continue with the fix.
  const located = lockedAnswer("locate");
  if (located?.kind === "line") {
    step = 2;
    locOk = located.line === BUG_LINE;
  }
  mgShell(
    c,
    `The code must follow the <b>expected behavior</b> below, but one line is wrong. <b>Step 1:</b> tap the wrong line and confirm. <b>Step 2:</b> choose the line that fixes it.`,
    `<div class="box"><b>Expected behavior</b>Escape works when the player has <b>at least 3 keys</b> AND power is <b>at least 50%</b>.</div>
     <div class="fh"><span>escape.py</span><span>PYTHON</span></div><div class="src" id="code"></div><div class="lbl" id="stp"></div><div class="opts" id="fx"></div>`,
    "",
  );
  const draw = (): void => {
    $("code").innerHTML = BUG_CODE.map(
      (l, i) =>
        `<button class="l tap${line === i && step === 1 ? " sel" : ""}${step === 2 && i === BUG_LINE ? " bp" : ""}" data-l="${i}" ${step === 2 ? "disabled" : ""}><span class="n">${i + 1}</span>${HT(step === 2 && i === BUG_LINE && fix !== null ? BUG_FIXES[fix]! : l)}</button>`,
    ).join("");
    $("stp").textContent = step === 1 ? "Step 1 of 2 // Tap the wrong line" : "Step 2 of 2 // Pick the fix for line 3";
    $("fx").innerHTML =
      step === 2
        ? BUG_FIXES.map((f, i) => `<button class="${fix === i ? "sel" : ""}" data-x="${i}"><span class="ab">${"ABC"[i]}</span><code>${HT(f.trim())}</code></button>`).join("")
        : "";
    if (step === 1) setGo(line === null ? "Tap a line first" : `Confirm line ${line + 1}`, line !== null);
    else setGo(fix === null ? "Pick a fix" : "Apply patch", fix !== null);
  };
  draw();
  $("mgB").onclick = (e) => {
    const t = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>("button");
    if (!t || locked) return;
    const l = t.dataset["l"];
    const x = t.dataset["x"];
    if (step === 1 && l !== undefined) {
      line = Number(l);
      draw();
    } else if (step === 2 && x !== undefined) {
      fix = Number(x);
      draw();
    }
  };
  onGo(() => {
    if (locked) return;
    if (step === 1) {
      if (line === null) return;
      locOk = line === BUG_LINE;
      submitObjective("locate", { kind: "line", line });
      toast(locOk ? "Right line! Now fix it." : "Not that one. The bug is on line 3 (highlighted).");
      step = 2;
      draw();
      return;
    }
    if (fix === null) return;
    locked = true;
    const fixOk = fix === BUG_CORRECT_FIX;
    submitObjective("fix", { kind: "choice", choice: fix });
    fin(
      locOk && fixOk ? "good" : locOk || fixOk ? "part" : "badx",
      `<b>${fixOk ? "Patch applied." : "Patch rejected. The right fix is A."}</b> <code>power &lt;= 50</code> lets only players with LOW power escape, the opposite of the rule. "At least 50%" means 50 or more: <code>power &gt;= 50</code>. Option B (<code>&gt; 50</code>) would wrongly block a player with exactly 50%. IDE inspections catch many mistakes, but logic bugs like this one need tests and careful reading.`,
      () => {
        closeFeedback();
        close();
      },
    );
  });
  onTest(() => {
    if (locked) return;
    if (step === 1) line = BUG_LINE;
    else fix = BUG_CORRECT_FIX;
    draw();
  });
  onSkip(() => {
    locked = true;
    skipActive();
    closeFeedback();
    close();
    toast("Skipped.");
  });
}
