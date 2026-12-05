import { HT, $ } from "../../ui/dom";
import { toast } from "../../ui/hud";
import { fin, mgShell, onGo, onSkip, onTest, setGo, type ShellSpec } from "../../ui/minigame";
import { close } from "../../ui/popup";
import { closeFeedback, skipActive, submitObjective } from "../flow";

export const REGEX_CODES: readonly (readonly [string, 0 | 1])[] = [
  ["AB123", 1],
  ["ABC123", 0],
  ["XY987", 1],
  ["AB12", 0],
  ["123AB", 0],
];
export const REGEX_RULES = ["^[A-Z]{2}[0-9]{3}$", "^[A-Z]+[0-9]+$", "^[0-9]{3}[A-Z]{2}$"] as const;
export const REGEX_CORRECT_RULE = 0;

const WHY: Readonly<Record<string, string>> = {
  AB123: "2 letters + 3 digits",
  ABC123: "3 letters",
  XY987: "2 letters + 3 digits",
  AB12: "only 2 digits",
  "123AB": "digits come first",
};

export function countCorrectCodes(cl: readonly (number | null)[]): number {
  return REGEX_CODES.filter(([, v], i) => cl[i] === v).length;
}

export function mgRegex(c: ShellSpec): void {
  let cl: (number | null)[] = [null, null, null, null, null];
  let rule: number | null = null;
  let locked = false;
  mgShell(
    c,
    `<b>Policy:</b> a valid code is exactly <b>2 uppercase letters followed by exactly 3 digits</b>, and nothing else. Step 1: decide for each code whether it follows the policy. Step 2: pick the pattern that enforces it.`,
    `<div class="lbl">1 // Allow or block each code</div><div id="rows"></div>
     <div class="lbl">2 // Pick the validation rule</div>
     <div class="legend"><span><code>^</code> start of the code</span><span><code>$</code> end of the code</span><span><code>[A-Z]</code> one uppercase letter</span><span><code>[0-9]</code> one digit</span><span><code>{2}</code> exactly 2 times</span><span><code>+</code> 1 or more times</span></div>
     <div id="rules"></div>`,
    "",
  );
  const draw = (): void => {
    $("rows").innerHTML = REGEX_CODES.map(
      ([v], i) =>
        `<div class="rrow"><code class="big">${v}</code><span><button class="al${cl[i] === 1 ? " on" : ""}" data-r="${i}" data-v="1">ALLOW</button><button class="bl${cl[i] === 0 ? " on" : ""}" data-r="${i}" data-v="0">BLOCK</button></span></div>`,
    ).join("");
    $("rules").innerHTML = REGEX_RULES.map(
      (p, i) => `<button class="rad${rule === i ? " on" : ""}" data-p="${i}"><i></i><span class="ab">${"ABC"[i]}</span><code>${HT(p)}</code></button>`,
    ).join("");
    const k = cl.filter((x) => x !== null).length;
    setGo(k < 5 ? `Classify all codes (${k}/5)` : rule === null ? "Pick a rule" : "Activate firewall", k === 5 && rule !== null);
  };
  draw();
  $("mgB").onclick = (e) => {
    if (locked) return;
    const t = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>("button");
    if (!t) return;
    const r = t.dataset["r"];
    const p = t.dataset["p"];
    if (r !== undefined) cl[Number(r)] = Number(t.dataset["v"]);
    else if (p !== undefined) rule = Number(p);
    draw();
  };
  onGo(() => {
    if (locked || rule === null || cl.some((x) => x === null)) return;
    locked = true;
    const k = countCorrectCodes(cl);
    const pick = rule;
    submitObjective("classification", k === REGEX_CODES.length);
    submitObjective("pattern", pick === REGEX_CORRECT_RULE);
    $("rows").innerHTML = REGEX_CODES.map(
      ([v, a], i) =>
        `<div class="rrow"><code class="big">${v}</code><span class="sm res ${cl[i] === a ? "okt" : "badt"}">${a ? "ALLOW" : "BLOCK"} · ${WHY[v]} ${cl[i] === a ? "✓" : "✗"}</span></div>`,
    ).join("");
    $("rules")
      .querySelectorAll<HTMLButtonElement>(".rad")
      .forEach((b) => {
        const i = Number(b.dataset["p"]);
        if (i === REGEX_CORRECT_RULE) b.classList.add("okb");
        else if (i === pick) b.classList.add("badb");
      });
    const good = k === 5 && pick === 0;
    fin(
      good ? "good" : k || pick === 0 ? "part" : "badx",
      `<b>${k}/5 codes right, rule ${pick === 0 ? "A is correct" : `${"ABC"[pick]} is wrong; the right one is A`}.</b> <code>^[A-Z]{2}[0-9]{3}$</code> reads: start, exactly 2 letters, exactly 3 digits, end. Rule B uses <code>+</code> ("one or more"), so it would also let ABC123 and AB12 through. Rule C expects the digits first. JetBrains IDEs can check a regex against sample text right in the editor.`,
      () => {
        closeFeedback();
        close();
      },
    );
  });
  onTest(() => {
    if (locked) return;
    cl = REGEX_CODES.map((x) => x[1]);
    rule = REGEX_CORRECT_RULE;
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
