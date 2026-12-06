import { V, getCamX, type RoomShader, type ShaderOut, type WorldObject } from "../engine";
import { G, ell, leaf, outlined, rect } from "../engine/grid";
import { col, fr, hash, nz } from "../engine/math";
import { RS } from "../game/state";
import type { Computer } from "../sprites/computer";
import { pixGrid, queueFn, queuePx } from "../sprites/pixels";
import { doorSign } from "./doors";
import { water } from "./pond";
import { JS, tok } from "./tokens";

type RGB = readonly [number, number, number];

export const CRYS: readonly (readonly [number, number, number, number])[] = [
  [0.1, 0.27, 1, 0],
  [0.3, 0.28, 0.8, 1],
  [0.62, 0.27, 1, 0],
  [0.16, 0.86, 0.7, 1],
  [0.5, 0.9, 0.8, 0],
  [0.86, 0.88, 0.9, 1],
];

export const CAGE_AT = { x: 0.75, y: 0.62 } as const;

const SIGN = "FREE KODEE";

export interface CaveState {
  /** Time the hero ending lifted the bars, 0 if not. */
  freed: number;
  /** Time the black hole opened under the cage, 0 if not. */
  sinkT0: number;
  /** Screen y of the hole line; everything below it is clipped while sinking. */
  holeY: number;
  /** Kodee has left the cage and is drawn as a follower. */
  petOut: boolean;
  pcs: readonly Computer[];
}

export const CS: CaveState = { freed: 0, sinkT0: 0, holeY: 0, petOut: false, pcs: [] };

export function resetCave(pcs: readonly Computer[]): void {
  CS.freed = 0;
  CS.sinkT0 = 0;
  CS.holeY = 0;
  CS.petOut = false;
  CS.pcs = pcs;
}

/** World position of the hole that opens under the cage. */
export function holeAt(): { x: number; y: number } {
  return { x: CAGE_AT.x * V.WW, y: CAGE_AT.y * V.H + 0.015 * V.U };
}

function caveExit(X: number, Y: number, t: number, o: ShaderOut): boolean {
  const p = (X - 0.9) / 0.07;
  const q = (Y - 0.07) / 0.215;
  const ax = (p - 0.5) / 0.42;
  const ay = (q - 0.38) / 0.38;
  const inA = q > 0.38 ? Math.abs(ax) < 1 : ax * ax + ay * ay < 1;
  const rim = q > 0.38 ? Math.abs(Math.abs(ax) - 1) < 0.14 : Math.abs(ax * ax + ay * ay - 1) < 0.28;
  if (!inA && !rim) return false;
  const open = RS.doorOpen;
  if (rim) {
    o.c = "#";
    o.r = open ? 255 : 170;
    o.g = open ? 230 : 160;
    o.b = 150;
    o.bg = "#120e0a";
    return true;
  }
  if (open) {
    const g = 0.75 + 0.25 * Math.sin(t * 2 - q * 5);
    o.c = q < 0.6 ? (g > 0.9 ? "@" : "#") : "%";
    o.r = 255 * g;
    o.g = 245 * g;
    o.b = 200 * g;
    o.bg = "#3a3420";
    return true;
  }
  o.c = Math.abs(fr(p * 5) - 0.5) < 0.12 ? "|" : "=";
  o.r = 120;
  o.g = 110;
  o.b = 120;
  o.bg = "#0c0a10";
  return true;
}

export const caveGround: RoomShader = (X, Y, wx, wy, t, r, o, k, i, j) => {
  const { WW, H, U } = V;
  const { cw, chh } = G;
  let lr = 0;
  let lg = 0;
  let lb = 0;
  for (const c of CRYS) {
    const d = Math.hypot(wx - c[0] * WW, (wy - c[1] * H) * 1.5);
    const f = c[2] * Math.max(0, 1 - d / (0.32 * U)) * (0.85 + 0.15 * Math.sin(t * 2 + c[0] * 20));
    const cc: RGB = c[3] ? [255, 70, 210] : [60, 230, 255];
    lr += cc[0] * f;
    lg += cc[1] * f;
    lb += cc[2] * f;
  }
  {
    const d = Math.hypot(wx - CAGE_AT.x * WW, (wy - CAGE_AT.y * H) * 1.5);
    const f = Math.max(0, 1 - d / (0.3 * U)) * (RS.doorOpen ? 1 : 0.5);
    lr += 255 * f * 0.6;
    lg += 200 * f * 0.6;
    lb += 120 * f * 0.6;
  }
  const lit = (c: RGB, L: number): void => {
    o.r = c[0] * L + lr * 0.55;
    o.g = c[1] * L + lg * 0.55;
    o.b = c[2] * L + lb * 0.55;
  };
  if (Y < 0.3) {
    const cx = Math.floor((CAGE_AT.x * WW - getCamX()) / cw);
    const cy = Math.floor((0.15 * H) / chh);
    if (j === cy) {
      const ch = SIGN[i - cx + Math.floor(SIGN.length / 2)];
      if (ch && ch !== " ") {
        const fl = 0.8 + 0.2 * Math.sin(t * 5);
        o.c = ch;
        o.r = 255 * fl;
        o.g = 210 * fl;
        o.b = 120 * fl;
        o.bg = "#1c1004";
        return;
      }
    }
    const col2 = Math.floor(wx / (0.025 * U));
    const stal = 0.04 + 0.1 * hash(col2) * Math.abs(Math.sin((fr(wx / (0.025 * U)) - 0.5) * Math.PI));
    if (Y < stal) {
      const rock = nz(wx * 0.03, wy * 0.06);
      o.c = rock > 0.5 ? "V" : "v";
      lit([70, 65, 80], 0.4 + 0.4 * rock);
      return;
    }
    if (X > 0.9 && X < 0.97 && Y > 0.07 && caveExit(X, Y, t, o)) return;
    if (Y > 0.285) {
      o.c = "_";
      lit([90, 85, 100], 0.6);
      return;
    }
    const rock = nz(wx * 0.02, wy * 0.04);
    const L = 0.18 + 0.4 * rock;
    if (r < 0.025) {
      o.c = tok(JS, (wx | 0) + j);
      o.r = 60;
      o.g = 200;
      o.b = 230;
      return;
    }
    o.c = rock > 0.62 ? "#" : rock > 0.48 ? "%" : rock > 0.34 ? "=" : ":";
    lit([60, 58, 72], L);
    return;
  }
  const n = nz(wx * 0.015, wy * 0.03);
  const pud = nz(wx * 0.006 + 3, wy * 0.014);
  if (pud > 0.66) {
    water(wx, wy, t, r, o, k, false);
    o.r += lr * 0.35;
    o.g += lg * 0.35;
    o.b += lb * 0.35;
    return;
  }
  for (const p of CS.pcs) {
    if (!p.done) continue;
    if (Math.abs(wy - (p.y + 0.015 * U)) < chh * 0.5 && wx > p.x && wx < 0.73 * WW) {
      o.c = "=";
      const f = 0.6 + 0.4 * Math.sin(wx * 0.05 - t * 8);
      o.r = 255 * f;
      o.g = 200 * f;
      o.b = 90 * f;
      return;
    }
  }
  const L = 0.12 + 0.3 * n;
  o.c = r < 0.08 ? "." : n > 0.62 ? ":" : n > 0.5 ? "." : " ";
  if (o.c === " " && lr + lg + lb > 60) o.c = ".";
  lit([70, 68, 82], L);
};

export function caveDoorSign(): void {
  doorSign(0.935 * V.WW - getCamX(), 0.05 * V.H);
}

export function caveDoorBox(camX: number): [number, number, number, number] {
  return [0.9 * V.WW - camX, 0.07 * V.H, 0.97 * V.WW - camX, 0.3 * V.H];
}

export function createCrystal(m: number, ph: number, s0: number): WorldObject {
  return {
    x: 0,
    y: 0,
    draw: (sx, sy, t) =>
      outlined(() => {
        const s = V.U * (0.7 + 0.4 * s0);
        const c: RGB = m ? [255, 90, 215] : [80, 235, 255];
        const pulse = 0.8 + 0.2 * Math.sin(t * 2 + ph);
        ell(sx, sy, 0.07 * s, 0.02 * s, () => [".", c[0] * 0.4, c[1] * 0.4, c[2] * 0.4, col(c[0] * 0.08, c[1] * 0.08, c[2] * 0.08)]);
        for (let n = 0; n < 6; n++) {
          const an = -0.7 + 1.4 * hash(n + ph * 7);
          const len = s * (0.05 + 0.07 * hash(n + 3));
          const wid = s * (0.008 + 0.006 * hash(n + 5));
          leaf(sx + (hash(n + 9) - 0.5) * 0.04 * s, sy, an, len, wid, 0, [c[0] * pulse, c[1] * pulse, c[2] * pulse], true);
        }
      }),
  };
}

function drawCage(x: number, y: number, t: number, clip: number | null): void {
  const s = V.U;
  const { cw, chh } = G;
  const lift = CS.freed ? Math.min(1, (t - CS.freed) * 1.2) : 0;
  const w = 0.3 * s;
  const h = 0.32 * s;
  ell(x, y, w * 0.6, w * 0.16, (nx, ny) => {
    const d = Math.hypot(nx, ny);
    return [d > 0.85 ? "o" : d > 0.6 ? "=" : ".", 255 * (0.5 + 0.5 * d), 60, 210, "#14041a"];
  });
  const pose = RS.room === 3 && RS.doorOpen && !CS.freed ? "sad" : "shocked";
  const KP = CS.petOut ? null : pixGrid(pose, 30, true);
  if (KP) queuePx(KP, x, y - 0.01 * s, false, false, clip);
  if (lift < 1)
    queueFn(
      y + 0.001,
      (ctx) => {
        ctx.fillStyle = "rgba(205,215,255,.9)";
        for (let b = 0; b < 9; b++) {
          const bx = x - w / 2 + (b * w) / 8;
          const top = y - h;
          const bot = y - lift * h * 0.95;
          if (bot > top + 2) ctx.fillRect(Math.round(bx - 1), top, 3, bot - top);
        }
      },
      clip,
    );
  if (lift < 1)
    for (let b = 0; b < 9; b++) {
      const bx = x - w / 2 + (b * w) / 8;
      const top = y - h;
      const bot = y - lift * h * 0.95;
      if (bot <= top + 2) continue;
      rect(bx - cw * 0.4, top, bx + cw * 0.4, bot, () => ["|", 200, 210, 255, "#0a0a1a"]);
    }
  rect(x - w / 2 - cw, y - h - chh, x + w / 2 + cw, y - h, () => ["=", 230, 230, 255, "#14142a"]);
  if (!CS.freed) rect(x - cw * 2, y - h * 0.12, x + cw * 2, y - h * 0.12 + chh, () => ["#", 255, 200, 60, "#2a1a04"]);
}

export function createCage(): WorldObject {
  return {
    x: 0,
    y: 0,
    draw: (sx, sy, t) => {
      if (!CS.sinkT0) return outlined(() => drawCage(sx, sy, t, null), [255, 80, 220]);
      const sk = Math.max(0, t - CS.sinkT0 - 0.9) * 0.16 * V.U;
      if (sk > 0.45 * V.U) return;
      G.clipJ = Math.floor(CS.holeY / G.chh);
      const set = outlined(() => drawCage(sx, sy + sk, t, CS.holeY), [255, 80, 220]);
      G.clipJ = -1;
      return set;
    },
  };
}
