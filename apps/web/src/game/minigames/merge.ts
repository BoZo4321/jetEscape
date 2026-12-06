import { MERGE_CONFLICTS, type MergeSide } from "@jetescape/shared";
import { $ } from "../../ui/dom";
import { toast } from "../../ui/hud";
import { fin, mgShell, onGo, onSkip, onTest, setGo, type ShellSpec } from "../../ui/minigame";
import { close } from "../../ui/popup";
import { closeFeedback, skipActive, submitActive } from "../flow";

export const YOURS = 0;
export const INCOMING = 1;
export type Side = typeof YOURS | typeof INCOMING;
/** Button index -> side name sent in the answer. */
const SIDES: readonly MergeSide[] = ["yours", "incoming"];

export { MERGE_CONFLICTS };

/** Button index of the side that resolves conflict block `i` correctly. */
export const correctSide = (i: number): Side => (MERGE_CONFLICTS[i]?.[4] === "yours" ? YOURS : INCOMING);

export function countCorrectMerges(ch: readonly (number | null)[]): number {
  return MERGE_CONFLICTS.filter((_, i) => ch[i] === correctSide(i)).length;
}

export function mgMerge(c: ShellSpec): void {
  let ch: (number | null)[] = [null, null, null];
  let locked = false;
  mgShell(
    c,
    `You and a teammate changed the <b>same lines</b>, so Git cannot decide which version to keep. For each conflict, keep the version that meets the system requirements. The preview at the bottom shows the final merged code.`,
    `<div id="cf"></div><div class="box prev"><div class="lbl">Merged result // live preview</div><div id="pv"></div></div>`,
    "",
  );
  const draw = (): void => {
    $("cf").innerHTML = MERGE_CONFLICTS.map(
      ([n, req, y, inc], i) =>
        `<div class="lbl">Conflict ${i + 1} // ${n}</div><div class="need">Need: ${req}</div><div class="mrg">${(
          [
            [y, "Your change"],
            [inc, "Incoming change"],
          ] as const
        )
          .map(
            ([code, lab], s) =>
              `<button class="side${ch[i] === s ? " on" : ""}" data-c="${i}" data-s="${s}"><span class="lb">${lab}</span><code>${code}</code><span class="acc"><i></i>${ch[i] === s ? "Kept" : "Keep this"}</span></button>`,
          )
          .join("")}</div>`,
    ).join("");
    $("pv").innerHTML = MERGE_CONFLICTS.map((x, i) => {
      const s = ch[i];
      return `<code class="pl${s === null || s === undefined ? " un" : ""}">${s === null || s === undefined ? "// unresolved conflict" : s === YOURS ? x[2] : x[3]}</code>`;
    }).join("");
    const k = ch.filter((x) => x !== null).length;
    setGo(k === 3 ? "Apply merge" : `Resolve all conflicts (${k}/3)`, k === 3);
  };
  draw();
  $("mgB").onclick = (e) => {
    if (locked) return;
    const t = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>("button");
    const ci = t?.dataset["c"];
    if (!t || ci === undefined) return;
    ch[Number(ci)] = Number(t.dataset["s"]);
    draw();
  };
  onGo(() => {
    if (locked || ch.some((x) => x === null)) return;
    locked = true;
    const k = countCorrectMerges(ch);
    submitActive({ kind: "sides", sides: ch.map((s) => SIDES[s ?? 0]!) });
    document.querySelectorAll<HTMLButtonElement>("#cf .side").forEach((b) => {
      const i = Number(b.dataset["c"]);
      const s = Number(b.dataset["s"]);
      if (s === correctSide(i)) b.classList.add("okb");
      else if (s === ch[i]) b.classList.add("badb");
    });
    fin(
      k === 3 ? "good" : k ? "part" : "badx",
      `<b>${k}/3 conflicts resolved correctly.</b> Unlocked door → incoming <code>door.unlock()</code>. Alarm off → your <code>alarm.disable()</code>. Backup on → your <code>backup.start()</code>. "Accept all mine" or "accept all theirs" would both break something; the IDE's merge view lets you choose block by block.`,
      () => {
        closeFeedback();
        close();
      },
    );
  });
  onTest(() => {
    if (locked) return;
    ch = MERGE_CONFLICTS.map((_, i) => correctSide(i));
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
