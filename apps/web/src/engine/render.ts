import { G, allocGrid } from "./grid";
import { col } from "./math";

export interface View {
  W: number;
  H: number;
  U: number;
  WW: number;
  dpr: number;
  fs: number;
  trans: number;
}

export const V: View = { W: 0, H: 0, U: 0, WW: 0, dpr: 1, fs: 6, trans: 0 };

const FONT = '"JetBrains Mono",Consolas,monospace';
const GLITCH = "#$%&@!?{}<>/\\";

let stage: HTMLElement;
let cv: HTMLCanvasElement;
let ctx: CanvasRenderingContext2D;
let gl: HTMLCanvasElement;
let gctx: CanvasRenderingContext2D;

export function initCanvas(stageEl: HTMLElement, main: HTMLCanvasElement, glow: HTMLCanvasElement): void {
  const c = main.getContext("2d");
  const g = glow.getContext("2d");
  if (!c || !g) throw new Error("Canvas 2D is not supported");
  stage = stageEl;
  cv = main;
  ctx = c;
  gl = glow;
  gctx = g;
}

export function canvasRect(): DOMRect {
  return cv.getBoundingClientRect();
}

export function resize(): void {
  const r = stage.getBoundingClientRect();
  V.W = r.width;
  V.H = r.height;
  V.U = V.H;
  V.dpr = Math.min(2, devicePixelRatio || 1);
  for (const c of [cv, gl]) {
    c.width = V.W * V.dpr;
    c.height = V.H * V.dpr;
  }
  const target = V.W > V.H ? 190 : 82;
  V.fs = Math.max(6, Math.min(11, V.W / (0.6 * target)));
  ctx.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
  ctx.font = `${V.fs}px ${FONT}`;
  ctx.textBaseline = "top";
  const cw = ctx.measureText("M").width;
  const chh = Math.round(V.fs * 1.12);
  allocGrid(Math.ceil(V.W / cw), Math.ceil(V.H / chh), cw, chh);
  V.WW = Math.max(V.W * 2.2, V.H * 2.6);
}

export function scramble(amount: number): void {
  V.trans = amount;
}

export function draw(after?: (ctx: CanvasRenderingContext2D, U: number) => void, k = 1): void {
  const { N, cols, cw, chh, BC, BR, BG, BB, BK } = G;
  const trans = V.trans;
  ctx.clearRect(0, 0, V.W, V.H);
  for (let k = 0; k < N; k++) {
    let c = BC[k]!;
    const bg = BK[k];
    if (c === " " && !bg) continue;
    let r = BR[k]!;
    let g = BG[k]!;
    let b = BB[k]!;
    const x = (k % cols) * cw;
    const y = ((k / cols) | 0) * chh;
    if (trans > 0 && Math.random() < trans * 0.9) {
      c = GLITCH[(Math.random() * GLITCH.length) | 0]!;
      r = g = b = 60 + Math.random() * 120;
    } else if (bg) {
      ctx.fillStyle = bg;
      ctx.fillRect(x, y, cw + 0.6, chh + 0.6);
    }
    if (c === " ") continue;
    ctx.fillStyle = col(r, g, b);
    if (c === "▀") {
      ctx.fillRect(x, y, cw + 0.6, chh / 2 + 0.4);
      continue;
    }
    if (c === "▄") {
      ctx.fillRect(x, y + chh / 2, cw + 0.6, chh / 2 + 0.6);
      continue;
    }
    ctx.fillText(c, x, y + 1);
  }
  if (after) after(ctx, V.U);
  if (trans > 0) V.trans = Math.max(0, trans - 0.03 * k);
  gctx.setTransform(1, 0, 0, 1, 0, 0);
  gctx.clearRect(0, 0, gl.width, gl.height);
  gctx.drawImage(cv, 0, 0);
}
