import { DENSE, cl, col, dense, fr } from "./math";

export type RGB = readonly [number, number, number];
export type Bg = string | null | undefined;
export type Glyph = readonly [string, number, number, number, Bg?];
export type CellFn = (nx: number, ny: number, i: number, j: number) => Glyph | null | undefined;

export interface Grid {
  cols: number;
  rows: number;
  N: number;
  cw: number;
  chh: number;
  rnd: Float32Array;
  BC: string[];
  BR: Uint8ClampedArray;
  BG: Uint8ClampedArray;
  BB: Uint8ClampedArray;
  BK: (string | null)[];
  WT: Uint8Array;
  OB: Uint8Array;
  STAMP: Int32Array;
  stampN: number;
  capSet: number[] | null;
  cap: [number, number, number, number] | null;
  drawingObj: boolean;
  clipJ: number;
}

export const G: Grid = {
  cols: 0,
  rows: 0,
  N: 0,
  cw: 1,
  chh: 1,
  rnd: new Float32Array(0),
  BC: [],
  BR: new Uint8ClampedArray(0),
  BG: new Uint8ClampedArray(0),
  BB: new Uint8ClampedArray(0),
  BK: [],
  WT: new Uint8Array(0),
  OB: new Uint8Array(0),
  STAMP: new Int32Array(0),
  stampN: 1,
  capSet: null,
  cap: null,
  drawingObj: false,
  clipJ: -1,
};

export function allocGrid(cols: number, rows: number, cw: number, chh: number): void {
  const N = cols * rows;
  G.cols = cols;
  G.rows = rows;
  G.N = N;
  G.cw = cw;
  G.chh = chh;
  G.rnd = new Float32Array(N);
  for (let k = 0; k < N; k++) G.rnd[k] = fr(Math.sin((k % cols) * 12.9898 + ((k / cols) | 0) * 78.233) * 43758.5453);
  G.BC = new Array<string>(N).fill(" ");
  G.BR = new Uint8ClampedArray(N);
  G.BG = new Uint8ClampedArray(N);
  G.BB = new Uint8ClampedArray(N);
  G.BK = new Array<string | null>(N).fill(null);
  G.WT = new Uint8Array(N);
  G.OB = new Uint8Array(N);
  G.STAMP = new Int32Array(N);
}

export function put(i: number, j: number, c: string, r: number, g: number, b: number, bg?: Bg): void {
  if (i < 0 || j < 0 || i >= G.cols || j >= G.rows || (G.clipJ >= 0 && j > G.clipJ)) return;
  const k = j * G.cols + i;
  G.BC[k] = c;
  G.BR[k] = r;
  G.BG[k] = g;
  G.BB[k] = b;
  G.BK[k] = bg || null;
  if (G.drawingObj) G.OB[k] = 1;
  if (G.capSet && G.STAMP[k] !== G.stampN) {
    G.STAMP[k] = G.stampN;
    G.capSet.push(k);
  }
  const cap = G.cap;
  if (cap) {
    const x = i * G.cw;
    const y = j * G.chh;
    if (x < cap[0]) cap[0] = x;
    if (y < cap[1]) cap[1] = y;
    if (x + G.cw > cap[2]) cap[2] = x + G.cw;
    if (y + G.chh > cap[3]) cap[3] = y + G.chh;
  }
}

export const putPx = (x: number, y: number, c: string, r: number, g: number, b: number, bg?: Bg): void =>
  put(Math.floor(x / G.cw), Math.floor(y / G.chh), c, r, g, b, bg);

export function cells(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  f: (i: number, j: number, x: number, y: number) => void,
): void {
  const { cw, chh } = G;
  const i0 = Math.max(0, Math.floor(x0 / cw));
  const i1 = Math.min(G.cols - 1, Math.ceil(x1 / cw));
  const j0 = Math.max(0, Math.floor(y0 / chh));
  const j1 = Math.min(G.rows - 1, Math.ceil(y1 / chh));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) f(i, j, i * cw + cw / 2, j * chh + chh / 2);
}

export function ell(cx: number, cy: number, rx: number, ry: number, fn: CellFn): void {
  cells(cx - rx, cy - ry, cx + rx, cy + ry, (i, j, x, y) => {
    const nx = (x - cx) / rx;
    const ny = (y - cy) / ry;
    if (nx * nx + ny * ny > 1) return;
    const m = fn(nx, ny, i, j);
    if (m) put(i, j, m[0], m[1], m[2], m[3], m[4]);
  });
}

export function rect(x0: number, y0: number, x1: number, y1: number, fn: CellFn): void {
  cells(x0, y0, x1, y1, (i, j, x, y) => {
    if (x < x0 || x > x1 || y < y0 || y > y1) return;
    const m = fn((x - x0) / (x1 - x0), (y - y0) / (y1 - y0), i, j);
    if (m) put(i, j, m[0], m[1], m[2], m[3], m[4]);
  });
}

export const sh3 = (c: RGB, L: number, ch: string, bgk = 0.14): Glyph => [
  ch,
  c[0] * L,
  c[1] * L,
  c[2] * L,
  col(c[0] * L * bgk, c[1] * L * bgk, c[2] * L * bgk),
];

export function ball(
  cx: number,
  cy: number,
  R: number,
  base: RGB,
  chars = DENSE,
  sq = 1,
  custom?: (x: number, y: number, L: number) => Glyph | null | undefined,
): void {
  ell(cx, cy, R, R * sq, (x, y) => {
    const d = x * x + y * y;
    const nz2 = Math.sqrt(1 - d);
    const L = cl(0.15 + 0.85 * Math.max(0, -0.5 * x - 0.55 * y + 0.67 * nz2));
    if (custom) {
      const m = custom(x, y, L);
      if (m) return m;
    }
    return sh3(base, L, d > 0.85 ? (x < 0 ? "(" : ")") : chars[Math.round(L * (chars.length - 1))]!);
  });
}

export function leaf(
  x0: number,
  y0: number,
  ang: number,
  len: number,
  wid: number,
  bend: number,
  base: RGB,
  vein = true,
): void {
  const st = Math.min(G.cw, G.chh) * 0.45;
  const n = Math.ceil(len / st);
  const dxA = Math.sin(ang);
  const dyA = -Math.cos(ang);
  for (let s = 0; s <= n; s++) {
    const p = s / n;
    const bx = x0 + dxA * len * p + bend * len * p * p;
    const by = y0 + dyA * len * p + Math.abs(bend) * len * p * p * 0.3;
    const w = wid * Math.pow(Math.sin(Math.PI * Math.min(1, p * 1.05)), 0.7) + 0.5;
    const tx = dxA + 2 * bend * p;
    const ty = dyA;
    const sl = Math.abs(tx) < 0.3 ? "|" : tx * ty < 0 ? "/" : "\\";
    for (let q = -w; q <= w; q += st) {
      const px = bx - dyA * q;
      const py = by + dxA * q;
      const e = Math.abs(q) / w;
      const L = cl(0.35 + 0.55 * (1 - e) * (0.6 + 0.4 * (1 - p)) + (q < 0 ? 0.08 : -0.05));
      putPx(
        px,
        py,
        vein && Math.abs(q) < st * 0.6 ? sl : e > 0.75 ? (q < 0 ? "(" : ")") : dense(L * 0.9),
        base[0] * L,
        base[1] * L,
        base[2] * L,
      );
    }
  }
}

export function outlined(fn: () => void, line?: RGB | null): number[] {
  G.stampN++;
  G.capSet = [];
  G.drawingObj = true;
  fn();
  G.drawingObj = false;
  const set = G.capSet;
  G.capSet = null;
  const st = G.stampN;
  const out: number[] = [];
  const { cols, rows, N, STAMP, BC, BR, BG, BB, BK, OB } = G;
  for (const k of set) {
    const i = k % cols;
    const j = (k / cols) | 0;
    for (let dj = -1; dj <= 1; dj++)
      for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ii = i + di;
        const jj = j + dj;
        if (ii < 0 || jj < 0 || ii >= cols || jj >= rows) continue;
        const n = jj * cols + ii;
        if (STAMP[n] === st || STAMP[n] === -st) continue;
        STAMP[n] = -st;
        out.push(n);
      }
  }
  for (const n of out) {
    const i = n % cols;
    const inS = (m: number): boolean => m >= 0 && m < N && STAMP[m] === st;
    const up = inS(n - cols);
    const dn = inS(n + cols);
    const lf = i > 0 && inS(n - 1);
    const rt = i < cols - 1 && inS(n + 1);
    OB[n] = 1;
    if (line) {
      BC[n] = (up || dn) && !(lf || rt) ? (dn ? "_" : "-") : (lf || rt) && !(up || dn) ? "|" : up || dn || lf || rt ? "+" : ".";
      BR[n] = line[0];
      BG[n] = line[1];
      BB[n] = line[2];
      BK[n] = "#000";
    } else {
      BC[n] = " ";
      BK[n] = "#020204";
    }
  }
  return set;
}
