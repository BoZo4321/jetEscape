import { V, onGroundCell, type WorldObject } from "../engine";
import { G, outlined, put, putPx } from "../engine/grid";
import { drawSprite, spriteGrid } from "./ascii";

export interface Computer extends WorldObject {
  q: number;
  done: boolean;
  box: [number, number, number, number] | null;
}

const CODE = [
  "fun main() {",
  "  val ok = true",
  "  if (ok) run()",
  "def run(x):",
  "  yield x * 2",
  "const f = () =>",
  "  render(app)",
  "import { ui }",
  "await load()",
];
const KW = /\b(fun|val|def|const|import|await|if|yield)\b/g;
const SB = "#050507";
const MARK = "[ ? ]";

function computerRows(): number {
  return Math.max(9, Math.round((0.19 * V.U) / G.chh));
}

function drawScreen(x: number, y: number, o: Computer, t: number): void {
  const rowsN = computerRows();
  const S = spriteGrid("logo", rowsN);
  if (!S) return;
  drawSprite("logo", x, y, rowsN);
  const { cols, BC, BR, BG } = G;
  const i0 = Math.floor(x / G.cw) - (S.w >> 1);
  const j0 = Math.floor(y / G.chh) - S.h;
  const a0 = i0 + Math.ceil(0.16 * S.w);
  const a1 = i0 + Math.floor(0.72 * S.w);
  const b0 = j0 + Math.ceil(0.3 * S.h);
  const b1 = j0 + Math.floor(0.7 * S.h);
  const curJ = j0 + Math.round(0.76 * S.h);
  const curOn = Math.sin(t * 5) > 0;
  if (!curOn)
    for (let i = i0; i < i0 + S.w; i++) {
      const k = curJ * cols + i;
      if (k >= 0 && k < BC.length && BC[k] === "#" && BR[k]! > 240 && BG[k]! > 240) put(i, curJ, " ", 0, 0, 0, SB);
    }
  for (let j = b0; j <= b1; j++) {
    const n = j - b0;
    const line = o.done
      ? n === Math.floor((b1 - b0) / 2)
        ? "  // solved"
        : ""
      : CODE[(((Math.floor(t * 1.2) + n + o.q * 3) % CODE.length) + CODE.length) % CODE.length]!;
    const kws: [number, number][] = [];
    KW.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = KW.exec(line))) kws.push([m.index, m.index + m[0].length]);
    for (let i = a0; i <= a1; i++) {
      const ci = i - a0;
      const ch = line[ci] || " ";
      const kw = kws.some(([p, q]) => ci >= p && ci < q);
      if (o.done) {
        put(i, j, ch, 60, 255, 150, "#04140c");
        continue;
      }
      put(i, j, ch, kw ? 255 : 150, kw ? 110 : 235, kw ? 200 : 210, SB);
    }
  }
}

function drawComputer(o: Computer, sx: number, sy: number, t: number): void {
  G.cap = [1e9, 1e9, -1e9, -1e9];
  outlined(() => drawScreen(sx, sy, o, t), o.done ? [60, 255, 150] : [95, 242, 255]);
  const b = G.cap;
  G.cap = null;
  if (b[0] > b[2]) {
    o.box = null;
    return;
  }
  o.box = b;
  if (!o.done) {
    const bob = Math.sin(t * 3 + o.q) * G.chh * 0.5;
    const cy = b[1] - G.chh * 1.3 + bob;
    MARK.split("").forEach((c, n) => putPx(sx + (n - 2) * G.cw, cy, c, 255, 220, 60, "#1a1404"));
  }
}

export function createComputer(x: number, y: number, q: number, done = false): Computer {
  const o: Computer = { x, y, q, done, box: null, draw: (sx, sy, t) => drawComputer(o, sx, sy, t) };
  return o;
}

export function computerRings(list: readonly Computer[]): () => void {
  return onGroundCell((wx, wy, t, O) => {
    for (const p of list) {
      if (p.done) continue;
      const d = Math.hypot(wx - p.x, (wy - p.y) * 2.4);
      if (Math.abs(d - 0.15 * V.U) < G.cw * 0.7) {
        O.c = Math.sin(t * 4 - d * 0.1) > 0 ? "o" : ".";
        O.r = 95;
        O.g = 242;
        O.b = 255;
        return true;
      }
    }
    return false;
  });
}
