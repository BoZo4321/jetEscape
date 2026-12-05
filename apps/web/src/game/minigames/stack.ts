import { HT, $ } from "../../ui/dom";
import { toast } from "../../ui/hud";
import { fin, mgShell, onGo, onSkip, onTest, setGo, type ShellSpec } from "../../ui/minigame";
import { close } from "../../ui/popup";
import { closeFeedback, skipActive, submitActive } from "../flow";

export const STACK_CODE = [
  "function main() { load(); }",
  "function load() {",
  "  check();",
  "  open();",
  "}",
  "function check() { validate(); }",
  "function validate() {",
  "  // BREAKPOINT: paused here",
  "}",
  "function open() { /* ... */ }",
] as const;
export const STACK_ANSWER = ["main", "load", "check", "validate"] as const;
export const STACK_CHOICES = ["validate", "open", "main", "check", "load"] as const;

export function countCorrectFrames(slots: readonly (string | null)[]): number {
  return slots.filter((f, i) => f === STACK_ANSWER[i]).length;
}

export function mgStack(c: ShellSpec): void {
  let s: (string | null)[] = [null, null, null, null];
  let locked = false;
  mgShell(
    c,
    `The program starts in <b>main()</b> and is <b>paused at line 8</b>. A call stack lists the functions that have started but not finished yet. Build the stack at the pause point: the first function called goes at the <b>bottom</b>, the current function on <b>top</b>. You may not need every frame.`,
    `<div class="src">${STACK_CODE.map((l, i) => `<div class="l${i === 7 ? " bp" : ""}"><span class="n">${String(i + 1).padStart(2, "0")}</span>${HT(l)}</div>`).join("")}</div>
     <div class="lbl">1 // Tap the functions in call order</div><div class="chips" id="chips"></div>
     <div class="lbl">2 // Your call stack</div>
     <div class="stk"><div class="cap">TOP — paused function</div><div id="slt"></div><div class="cap">BOTTOM — first function called</div></div>
     <p class="sm">Placed the wrong one? Tap it in the stack to remove it.</p>`,
    "",
  );
  const draw = (): void => {
    $("slt").innerHTML = [3, 2, 1, 0]
      .map((i) => `<button class="slot${s[i] ? " on" : ""}" data-s="${i}">${s[i] ? `${s[i]}() <span class="x">✕</span>` : `[ slot ${i + 1} ]`}</button>`)
      .join("");
    $("chips").innerHTML = STACK_CHOICES.map((f) => `<button class="chip" data-f="${f}" ${s.includes(f) ? "disabled" : ""}>${f}()</button>`).join("");
    const k = s.filter(Boolean).length;
    setGo(k === 4 ? "Restore call stack" : `Place 4 frames (${k}/4)`, k === 4);
  };
  draw();
  $("mgB").onclick = (e) => {
    if (locked) return;
    const t = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>("button");
    if (!t) return;
    const f = t.dataset["f"];
    const slot = t.dataset["s"];
    if (f) {
      const i = s.indexOf(null);
      if (i >= 0) {
        s[i] = f;
        draw();
      }
    } else if (slot !== undefined) {
      s[Number(slot)] = null;
      draw();
    }
  };
  onGo(() => {
    if (locked || s.some((f) => f === null)) return;
    locked = true;
    const k = countCorrectFrames(s);
    submitActive(k === 4);
    document.querySelectorAll<HTMLButtonElement>("#slt .slot").forEach((b) => {
      const i = Number(b.dataset["s"]);
      b.classList.add(s[i] === STACK_ANSWER[i] ? "okb" : "badb");
      b.innerHTML = s[i] + "()";
    });
    fin(
      k === 4 ? "good" : k ? "part" : "badx",
      `<b>${k}/4 frames in the right slot.</b> main() calls load(), load() calls check() first, and check() calls validate(), where the program is paused. So bottom → top: <b>main → load → check → validate</b>. open() comes after check() returns, so it has not started yet and is not on the stack. IntelliJ IDEA's debugger shows this list in its Frames panel.`,
      () => {
        closeFeedback();
        close();
      },
    );
  });
  onTest(() => {
    if (locked) return;
    s = [...STACK_ANSWER];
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
