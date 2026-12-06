import { HT, $ } from "../../ui/dom";
import { toast } from "../../ui/hud";
import { fin, mgShell, onGo, onSkip, onTest, setGo } from "../../ui/minigame";
import { close } from "../../ui/popup";
import type { QuizData } from "../challenges";
import { TEST } from "../config";
import { activeKey, closeFeedback, skipActive, submitActive } from "../flow";

const LETTERS = "ABCD";

export function mgQuiz(c: QuizData, after?: () => void): void {
  // The right option comes from the shared answer key; only used for feedback after the lock.
  const a = activeKey("choice")?.correct ?? -1;
  const order = TEST ? [a, ...c.o.map((_, n) => n).filter((n) => n !== a)] : c.o.map((_, n) => n);
  let pick: number | null = null;
  let locked = false;
  mgShell(
    c,
    c.how || "Tap the answer you think is right, then press Submit. You get one try.",
    `<p class="q">${HT(c.q)}</p>${c.code ? `<pre class="src kt">${HT(c.code)}</pre>` : ""}<div class="opts" id="qo">${order
      .map((n) => `<button data-i="${n}"><span class="ab">${LETTERS[n]}</span>${HT(c.o[n])}</button>`)
      .join("")}</div>`,
    "Pick an answer",
  );
  const qo = $("qo");
  const buttons = (): HTMLButtonElement[] => Array.from(qo.querySelectorAll("button"));
  const leave = (): void => {
    closeFeedback();
    if (after) after();
    else close();
  };
  qo.onclick = (e) => {
    const b = (e.target as HTMLElement | null)?.closest("button");
    if (!b || locked) return;
    pick = Number(b.dataset["i"]);
    for (const x of buttons()) x.classList.toggle("sel", x === b);
    setGo("Submit answer " + LETTERS[pick], true);
  };
  onGo(() => {
    if (pick === null || locked) return;
    const ok = pick === a;
    locked = true;
    submitActive({ kind: "choice", choice: pick });
    for (const x of buttons()) {
      x.classList.remove("sel");
      const n = Number(x.dataset["i"]);
      if (n === a) x.classList.add("ok");
      else if (n === pick) x.classList.add("bad");
    }
    fin(ok ? "good" : "badx", `<b>${ok ? "Correct!" : `Not quite. The answer is ${LETTERS[a]}.`}</b> ${c.x}`, leave, !!after);
  });
  onTest(() => qo.querySelector<HTMLButtonElement>(`[data-i="${a}"]`)?.click());
  onSkip(() => {
    locked = true;
    skipActive();
    leave();
    if (!after) toast("Skipped.");
  });
}
