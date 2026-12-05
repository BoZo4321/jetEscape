import { $ } from "../../ui/dom";
import { toast } from "../../ui/hud";
import { fin, mgShell, onGo, onSkip, onTest, setGo, type ShellSpec } from "../../ui/minigame";
import { close, setKeyHandler } from "../../ui/popup";
import { TEST } from "../config";
import { closeFeedback, skipActive, submitActive } from "../flow";
import { run } from "../run";

const KEYS = [1, 2, 3, 4, 5, 6, 7, 8, 9, "C", 0, "⌫"] as const;

export function toBCD(n: number): string[] {
  return String(n)
    .split("")
    .map((d) => (+d).toString(2).padStart(4, "0"));
}

export function randomCode(random: () => number): number {
  return 1000 + Math.floor(random() * 9000);
}

let codeRun = "";
let code = 0;

function codeForRun(): number {
  if (TEST) return 2026;
  if (codeRun !== run.state.runId) {
    codeRun = run.state.runId;
    code = randomCode(Math.random);
  }
  return code;
}

export function mgBinary(c: ShellSpec): void {
  const n = codeForRun();
  const D = String(n).split("");
  const G = toBCD(n);
  let ent = "";
  let shown = false;
  let locked = false;
  mgShell(
    c,
    `The code has <b>4 digits</b>. Each group of 4 bits is <b>one digit</b> of the code, written in binary. Convert every group to a decimal digit and enter the digits in the same order.<br><span class="ex">Example group: 0101 = 5</span>`,
    `<div class="lockc"><div class="big">TERMINAL LOCKED</div></div>
     <div class="bits" id="bits"></div>
     <div class="slots" id="slots"></div>
     <div class="pad" id="pad">${KEYS.map((k) => `<button data-k="${k}" aria-label="${k === "⌫" ? "Delete" : k === "C" ? "Clear" : k}">${k}</button>`).join("")}</div>`,
    "Enter 4 digits",
  );
  const drawBits = (): void => {
    $("bits").innerHTML = G.map(
      (g, gi) =>
        `<div class="grpw"><div class="grp">${[...g]
          .map((b, k) => `<div class="bit${b === "1" ? " one" : ""}"><span>${b}</span>${shown ? `<small>${b === "1" ? 8 >> k : "·"}</small>` : ""}</div>`)
          .join("")}</div><div class="gl">digit ${gi + 1}</div></div>`,
    ).join("");
  };
  const draw = (): void => {
    $("slots").innerHTML = [0, 1, 2, 3].map((i) => `<div class="${i === ent.length ? "cur" : ""}">${ent[i] || ""}</div>`).join("");
    setGo(ent.length === 4 ? `Unlock terminal with ${ent}` : `Enter 4 digits (${ent.length}/4)`, ent.length === 4);
  };
  drawBits();
  draw();
  const key = (k: string): void => {
    if (locked) return;
    if (k === "C") ent = "";
    else if (k === "⌫") ent = ent.slice(0, -1);
    else if (ent.length < 4) ent += k;
    draw();
  };
  $("pad").onclick = (e) => {
    const b = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>("button");
    if (b) key(b.dataset["k"] ?? "");
  };
  const submit = (): void => {
    if (locked || ent.length !== 4) return;
    const ok = ent === D.join("");
    locked = true;
    submitActive(ok);
    shown = true;
    drawBits();
    fin(
      ok ? "good" : "badx",
      `<b>${ok ? "ACCESS GRANTED." : `ACCESS DENIED. You entered ${ent}; the code was ${n}.`}</b> ${G.map((g, i) => `${g} = ${D[i]}`).join(" · ")}. Bit values in each group are 8, 4, 2, 1 from left to right.`,
      () => {
        closeFeedback();
        close();
      },
    );
  };
  setKeyHandler((e) => {
    if (/^[0-9]$/.test(e.key)) key(e.key);
    else if (e.key === "Backspace") key("⌫");
    else if (e.key === "Enter" && ent.length === 4) submit();
  });
  onGo(submit);
  onTest(() => {
    if (locked) return;
    ent = D.join("");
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
