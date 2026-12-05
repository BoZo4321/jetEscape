import { V, getCamX, type RoomShader, type WorldObject } from "../engine";
import { G, leaf, outlined, rect, sh3 } from "../engine/grid";
import { col, dense, fr, hash, mix } from "../engine/math";
import { doorSign, doorWall } from "./doors";

const WINDOWS = [0.1, 0.4] as const;
const BOOKS: readonly (readonly [number, number, number])[] = [
  [235, 90, 90],
  [90, 170, 245],
  [245, 200, 80],
  [120, 215, 140],
  [195, 120, 235],
  [240, 240, 240],
];
const POSTER: readonly (readonly [string, number])[] = [
  ["JetBrains", -2],
  ["----------", -1],
  ["BOOTH  GAME", 1],
  ["</>  2026", 2],
];

export const officeGround: RoomShader = (X, Y, wx, wy, t, r, o, _k, i, j) => {
  const { cw, chh } = G;
  const { WW, H, U } = V;
  if (Y < 0.3) {
    if (Y > 0.285) {
      o.c = "_";
      o.r = 150;
      o.g = 120;
      o.b = 95;
      return;
    }
    if (Y < 0.03) {
      o.c = "=";
      o.r = 170;
      o.g = 175;
      o.b = 195;
      o.bg = "#14151c";
      return;
    }
    for (const wx0 of WINDOWS) {
      if (X > wx0 && X < wx0 + 0.14 && Y > 0.06 && Y < 0.24) {
        const fx = X < wx0 + 0.004 || X > wx0 + 0.136 || Math.abs(X - wx0 - 0.07) < 0.003;
        const fy = Y < 0.068 || Y > 0.232 || Math.abs(Y - 0.15) < 0.006;
        if (fx || fy) {
          o.c = fx && fy ? "+" : fx ? "|" : "-";
          o.r = 235;
          o.g = 230;
          o.b = 220;
          o.bg = "#1c1c22";
          return;
        }
        const cloud = Math.sin(wx * 0.02 - t * 0.3) + Math.sin(wy * 0.05 + wx * 0.01 - t * 0.15) + 0.4 * Math.sin(wx * 0.07);
        if (cloud > 1.1) {
          o.c = cloud > 1.5 ? "@" : cloud > 1.3 ? "%" : "~";
          o.r = 255;
          o.g = 250;
          o.b = 245;
          return;
        }
        const kk = (Y - 0.06) / 0.18;
        o.c = r < 0.2 ? "." : ":";
        o.r = mix(110, 255, kk) * 0.7;
        o.g = mix(170, 190, kk) * 0.7;
        o.b = mix(255, 150, kk) * 0.7;
        return;
      }
    }
    if (X > 0.27 && X < 0.36 && Y > 0.04) {
      const sh = Math.floor((Y - 0.04) / 0.064);
      if (fr((Y - 0.04) / 0.064) < 0.14) {
        o.c = "=";
        o.r = 170;
        o.g = 110;
        o.b = 60;
        o.bg = "#1a0e06";
        return;
      }
      const b = Math.floor(wx / cw);
      const hb = hash(b + sh * 31);
      if (hb < 0.12) {
        o.c = " ";
        o.bg = "#0a0604";
        return;
      }
      const c = BOOKS[(hb * 6) | 0]!;
      o.c = hb > 0.7 ? "[" : "|";
      o.r = c[0];
      o.g = c[1];
      o.b = c[2];
      o.bg = col(c[0] * 0.15, c[1] * 0.15, c[2] * 0.15);
      return;
    }
    if (X > 0.6 && X < 0.76 && Y > 0.05 && Y < 0.25) {
      const p = (X - 0.6) / 0.16;
      const q = (Y - 0.05) / 0.2;
      if (p < 0.02 || p > 0.98 || q < 0.04 || q > 0.96) {
        o.c = p < 0.02 || p > 0.98 ? "|" : "=";
        o.r = 240;
        o.g = 240;
        o.b = 250;
        o.bg = "#1a1424";
        return;
      }
      const g = (p + q) / 2;
      const bg = col(mix(120, 255, g) * 0.35, mix(30, 110, g) * 0.35, mix(200, 40, g) * 0.35);
      const cx = Math.floor((0.68 * WW - getCamX()) / cw);
      const cy = Math.floor((0.15 * H) / chh);
      for (const [s, dy] of POSTER) {
        if (j === cy + dy) {
          const ch = s[i - cx + Math.floor(s.length / 2)];
          if (ch && ch !== " ") {
            o.c = ch;
            o.r = 255;
            o.g = dy === -1 ? 120 : 255;
            o.b = dy === -1 ? 200 : 255;
            o.bg = bg;
            return;
          }
        }
      }
      const L2 = 0.4 + 0.25 * Math.sin(p * 9 + q * 5 + t * 0.6);
      o.c = dense(L2 * 0.45);
      o.r = mix(140, 255, g) * L2 + 40;
      o.g = mix(40, 140, g) * L2;
      o.b = mix(220, 60, g) * L2 + 20;
      o.bg = bg;
      return;
    }
    if (X > 0.9 && X < 0.97 && Y > 0.07) {
      if (doorWall(X, Y, 0.9, 0.97, 0.07, 0.285, t, o)) return;
    }
    const pan = fr(wx / (0.06 * U)) < 0.04;
    o.c = pan ? "|" : r < 0.25 ? "." : " ";
    o.r = 150;
    o.g = 160;
    o.b = 190;
    o.bg = "#1b1e2a";
    return;
  }
  const row = Math.floor(wy / (0.045 * U));
  const pl = fr(wy / (0.045 * U));
  const grain = 0.5 + 0.5 * Math.sin(wx * 0.09 + row * 13.7) + 0.2 * Math.sin(wx * 0.031 - row);
  let beam = 0;
  for (const wx0 of WINDOWS) {
    const off = (Y - 0.3) * 0.6;
    const xx = X - wx0 - ((off * U) / WW) * 1.2;
    if (xx > 0 && xx < 0.14 && Y < 0.75) beam = Math.max(beam, 0.35 * (1 - (Y - 0.3) / 0.45) * (0.9 + 0.1 * Math.sin(t * 0.7)));
  }
  if (Math.abs(X - 0.5) < 0.12 && Math.abs(Y - 0.66) < 0.17) {
    const pat = fr((wx + wy) * 0.04) < 0.12 || fr((wx - wy) * 0.04) < 0.12;
    const brd = Math.abs(Math.abs(X - 0.5) - 0.115) * WW < cw || Math.abs(Math.abs(Y - 0.66) - 0.165) * H < chh * 0.7;
    const L = 0.35 + beam;
    o.c = brd ? "#" : pat ? "+" : dense(L * 0.4);
    o.r = mix(40, 170, L) + (pat || brd ? 60 : 0);
    o.g = mix(15, 60, L) + (brd ? 40 : 0);
    o.b = mix(70, 220, L) + (pat ? 30 : 0);
    return;
  }
  const L = 0.22 + 0.18 * grain + beam;
  o.c = pl < 0.12 ? "_" : dense(L * 0.5);
  o.r = mix(40, 235, L) + beam * 70;
  o.g = mix(24, 160, L) + beam * 45;
  o.b = mix(12, 90, L);
};

export function officeDoorSign(): void {
  doorSign(0.935 * V.WW - getCamX(), 0.06 * V.H);
}

function drawPlant(x: number, y: number, s0: number, ox: number, oy: number, t: number): void {
  const s = s0 * V.U * 0.6;
  rect(x - 0.035 * s, y - 0.06 * s, x + 0.035 * s, y, (p, q) =>
    q < 0.15 ? ["=", 220, 140, 90, "#1a0d06"] : sh3([190, 110, 70], 0.5 + 0.35 * (1 - p), fr(q * 5) < 0.15 ? "-" : " ", 0.25),
  );
  for (let n = 0; n < 18; n++) {
    const an = -1.2 + 2.4 * hash(n * 3.1 + ox);
    const sw = Math.sin(t * 1.1 + n + oy) * 0.06;
    const len = s * (0.09 + 0.08 * hash(n + 4));
    const wid = s * (0.012 + 0.008 * hash(n + 9));
    const g = hash(n + 2);
    leaf(x, y - 0.06 * s, an + sw, len, wid, an * 0.25, [mix(40, 110, g), mix(150, 230, g), mix(60, 110, g)]);
  }
}

export interface Plant extends WorldObject {
  s: number;
}

export function createPlant(x: number, y: number, s: number): Plant {
  const o: Plant = { x, y, s, draw: (sx, sy, t) => outlined(() => drawPlant(sx, sy, o.s || 1, o.x, o.y, t)) };
  return o;
}
