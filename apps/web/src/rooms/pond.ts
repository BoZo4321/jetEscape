import { V, getCamX, getPlayer, isPlayerMoving, type RoomShader, type ShaderOut, type WorldObject } from "../engine";
import { G, ball, outlined } from "../engine/grid";
import { col, dense, fr, hash, mix, nz } from "../engine/math";
import { RS } from "../game/state";
import { doorSign } from "./doors";
import { grass } from "./forest";
import { PY, tok } from "./tokens";

type RGB = readonly [number, number, number];

interface Ripple {
  x: number;
  y: number;
  t: number;
  life: number;
  sp: number;
  n: number;
}

interface Koi {
  x: number;
  y: number;
  c: number;
  s: number;
  a: number;
  ph: number;
  c1: RGB;
  c2: RGB;
  sp: number;
}

const LILY: readonly (readonly [number, number, number, number])[] = [
  [0.15, 0.76, 0.11, 1],
  [0.43, 0.88, 0.085, 0],
  [0.62, 0.7, 0.07, 0],
  [0.82, 0.8, 0.1, 1],
];

const KOIDEF: readonly (readonly [number, number, number, number, number, number, RGB, RGB, number])[] = [
  [0.2, 0.84, 0.12, 0.06, 0.22, 0, [255, 250, 245], [245, 70, 40], 0.52],
  [0.52, 0.9, 0.14, 0.04, -0.18, 1.7, [255, 140, 30], [255, 215, 120], 0.6],
  [0.64, 0.75, 0.09, 0.05, 0.27, 3.1, [250, 250, 250], [30, 30, 35], 0.6],
  [0.33, 0.72, 0.08, 0.04, -0.25, 4.4, [255, 200, 60], [255, 240, 180], 0.62],
  [0.8, 0.7, 0.06, 0.07, 0.2, 2.2, [255, 248, 240], [255, 120, 40], 0.5],
];

const DOCKS: readonly (readonly [number, number])[] = [
  [0.3, 0.52],
  [0.5, 0.52],
  [0.7, 0.52],
];

let ripples: Ripple[] = [];
let KOI: Koi[] = [];
let koiT = -1;
let lastPlayerRipple = 0;
let rainT = 0;

export function resetPond(): void {
  ripples = [];
  lastPlayerRipple = 0;
  rainT = 0;
}

function koiUpd(t: number): void {
  koiT = t;
  const { WW, H, U } = V;
  KOI = KOIDEF.map(([cx, cy, rx, ry, w, ph, c1, c2, sp]) => {
    const an = w * t + ph;
    const x = cx * WW + rx * WW * Math.cos(an);
    const y = cy * H + ry * H * Math.sin(an);
    const vx = -rx * WW * Math.sin(an) * w;
    const vy = ry * H * Math.cos(an) * w;
    const vl = Math.hypot(vx, vy) || 1;
    return { x, y, c: vx / vl, s: vy / vl, a: 0.075 * U, ph, c1, c2, sp };
  });
}

export function water(wx: number, wy: number, t: number, r: number, o: ShaderOut, k: number, withKoi: boolean): void {
  const { U } = V;
  const { cw } = G;
  G.WT[k] = 1;
  let rb = 0;
  for (const q of ripples) {
    const age = t - q.t;
    if (age > q.life) continue;
    const d = Math.hypot(wx - q.x, (wy - q.y) * 2.2);
    for (let n = 0; n < q.n; n++) {
      const rr = age * q.sp * U - n * 0.03 * U;
      if (rr < 0) continue;
      if (Math.abs(d - rr) < cw * 0.8) rb = Math.max(rb, (1 - age / q.life) * (1 - n * 0.25));
    }
  }
  if (rb > 0.1) {
    o.c = rb > 0.5 ? "O" : rb > 0.3 ? "o" : "~";
    o.r = 140 + 100 * rb;
    o.g = 200 + 50 * rb;
    o.b = 255;
    return;
  }
  const st2 = Math.sin(wx * 0.025 + Math.sin(wy * 0.08 + t * 0.8) * 2 - t * 0.6) * Math.sin(wy * 0.31 + t * 0.4);
  const L = 0.12 + 0.2 * nz(wx * 0.008 + t * 0.05, wy * 0.03);
  o.c = st2 > 0.55 ? "-" : st2 > 0.35 ? "_" : r < 0.08 ? "." : " ";
  o.r = mix(30, 110, L);
  o.g = mix(45, 140, L);
  o.b = mix(80, 190, L);
  if (withKoi) {
    if (koiT !== t) koiUpd(t);
    for (const f of KOI) {
      const ex = wx - f.x;
      const ey = wy - f.y;
      if (Math.abs(ex) > f.a * 2.6 || Math.abs(ey) > f.a * 2.6) continue;
      const u = ex * f.c + ey * f.s;
      const v = -ex * f.s + ey * f.c;
      const a = f.a;
      const b = a * 0.32;
      let hit = 0;
      let part = 0;
      if (u > -a && u < a) {
        const wv = v - (u < 0 ? Math.sin(t * 7 + u * 0.15) * b * 0.5 * (-u / a) : 0);
        const bw = b * (u > 0 ? Math.sqrt(1 - (u / a) ** 2) : 1 - 0.45 * (-u / a));
        if (Math.abs(wv) < bw) {
          hit = 1;
          part = Math.abs(wv) / bw;
        }
      } else if (u <= -a && u > -a * 1.7) {
        const tv = v - Math.sin(t * 7) * b * 0.7;
        const tw = b * 1.3 * ((-u - a) / (0.7 * a));
        if (Math.abs(tv) < tw) hit = 2;
      }
      if (hit) {
        const spot = nz((u + f.ph * 40) * 0.09, (v + f.ph * 20) * 0.18) > f.sp;
        const c = hit === 2 ? f.c2 : spot ? f.c2 : f.c1;
        const al = hit === 2 ? 0.32 : 0.48 - 0.15 * part;
        o.r = mix(o.r, c[0], al * 1.2);
        o.g = mix(o.g, c[1], al * 1.2);
        o.b = mix(o.b, c[2], al * 1.2);
        o.c = hit === 2 ? (r < 0.5 ? "<" : "~") : Math.abs(f.c) > 0.6 ? (part < 0.4 ? "=" : "-") : part < 0.4 ? ":" : ".";
        if (o.c === "<" && f.c < 0) o.c = ">";
        o.bg = col(o.r * 0.18, o.g * 0.18, o.b * 0.2);
        break;
      }
    }
  }
  if (r > 0.993) {
    o.c = tok(PY, (wx | 0) + (wy | 0));
    o.r = 90;
    o.g = 170;
    o.b = 230;
  }
}

export const pondGround: RoomShader = (X, Y, wx, wy, t, r, o, k) => {
  const { WW, H, U } = V;
  if (X > 0.88) {
    const cliffTop = 0.62 + 0.05 * Math.sin(wy * 0.05);
    if (Y < cliffTop) {
      const fall = X > 0.905 && X < 0.955;
      if (fall) {
        const gap = RS.doorOpen && X > 0.915 && X < 0.945 && Y > 0.32;
        if (gap) {
          const g = 0.6 + 0.4 * Math.sin(t * 3 - Y * 12);
          o.c = g > 0.8 ? "#" : g > 0.6 ? "+" : ":";
          o.r = 40 * g;
          o.g = 230 * g;
          o.b = 200 * g;
          o.bg = "#021410";
          return;
        }
        const f = fr(Y * 14 - t * 2.2 + hash(Math.floor(wx / G.cw)) * 3);
        o.c = f < 0.3 ? "|" : f < 0.55 ? "!" : ":";
        const L = 0.55 + 0.45 * f;
        o.r = 170 * L + 40;
        o.g = 220 * L + 30;
        o.b = 255 * L;
        o.bg = "#0a1a2a";
        return;
      }
      const rock = nz(wx * 0.03, wy * 0.05);
      const L = 0.18 + 0.35 * rock;
      o.c = rock > 0.62 ? "#" : rock > 0.45 ? "%" : rock > 0.3 ? "=" : ":";
      o.r = mix(40, 140, L);
      o.g = mix(45, 140, L);
      o.b = mix(55, 150, L);
      return;
    }
    if (Y < cliffTop + 0.06 && X > 0.89 && X < 0.97) {
      const f = Math.sin(wx * 0.1 + t * 6) * Math.sin(wy * 0.3 - t * 4);
      o.c = f > 0.3 ? "o" : f > -0.2 ? "~" : ".";
      o.r = 220;
      o.g = 240;
      o.b = 255;
      G.WT[k] = 1;
      return;
    }
  }
  const shore = 0.3 + 0.03 * Math.sin(wx * 0.01) + 0.02 * Math.sin(wx * 0.033);
  if (Y < shore) {
    const pg = nz(wx * 0.007, wy * 0.02) + 0.25 * (Y / shore);
    if (pg > 0.62) {
      grass(X, Y, wx, wy, t, r, o, 0.85);
      return;
    }
    const pb = nz(wx * 0.06, wy * 0.12);
    const L = 0.25 + 0.35 * pb + 0.15 * r;
    o.c = pb > 0.68 ? "o" : pb > 0.55 ? "0" : r < 0.3 ? "." : r < 0.55 ? ":" : r < 0.7 ? "," : " ";
    o.r = mix(50, 165, L);
    o.g = mix(45, 150, L);
    o.b = mix(40, 130, L);
    if (o.c === " ") {
      o.c = ".";
      o.r *= 0.6;
      o.g *= 0.6;
      o.b *= 0.6;
    }
    return;
  }
  if (Y < shore + 0.025) {
    o.c = r < 0.3 ? "o" : r < 0.6 ? "." : ":";
    o.r = 150 + r * 60;
    o.g = 135 + r * 50;
    o.b = 100;
    return;
  }
  for (const [px, py] of DOCKS) {
    if (Math.abs(X - px) * WW < 0.11 * U && Math.abs(Y - py) < 0.09) {
      const pl = fr(wx / (0.03 * U));
      o.c = pl < 0.12 ? "|" : "=";
      const L = 0.5 + 0.2 * r;
      o.r = 170 * L;
      o.g = 115 * L;
      o.b = 65 * L;
      o.bg = "#1c1006";
      return;
    }
  }
  for (const [px, py, pr, fl] of LILY) {
    const bob = Math.sin(t * 0.8 + px * 9) * 0.004;
    const dx = ((X - px) * WW) / U;
    const dy = (((Y - py - bob) * H) / U) * 1.9;
    const d = Math.hypot(dx, dy);
    if (d < pr) {
      const an = Math.atan2(dy, dx);
      const rot = 0.4 + 0.15 * Math.sin(t * 0.3 + px * 5);
      const da = Math.atan2(Math.sin(an - rot), Math.cos(an - rot));
      if (Math.abs(da) < 0.22 && d > pr * 0.08) break;
      if (fl) {
        const fd = d / (pr * 0.42);
        const pa = Math.cos(an * 8 + px * 3);
        const petal = fd < 0.55 + 0.45 * Math.abs(pa) * (1 - fd * 0.2);
        if (fd < 0.28) {
          o.c = fd < 0.14 ? "@" : "*";
          o.r = 255;
          o.g = 225;
          o.b = 80;
          o.bg = "#3a2a04";
          G.WT[k] = 0;
          return;
        }
        if (petal && fd < 1) {
          const tip = fd > 0.7;
          o.c = tip ? (pa > 0 ? "^" : "*") : "%";
          o.r = 255;
          o.g = tip ? 130 : 170;
          o.b = tip ? 190 : 210;
          o.bg = col(120, 35, 70);
          G.WT[k] = 0;
          return;
        }
      }
      const rim = d > pr * 0.88;
      const vein = Math.abs(Math.sin((an - rot) * 7)) < 0.12 && d > pr * 0.15;
      const L = rim ? 0.55 : 0.8 - (0.45 * d) / pr + 0.15 * Math.sin(an * 3);
      o.c = rim ? (r < 0.5 ? "o" : "O") : vein ? "/" : dense(L * 0.75);
      o.r = mix(15, rim ? 140 : 90, L);
      o.g = mix(55, rim ? 210 : 200, L);
      o.b = mix(25, rim ? 90 : 70, L);
      o.bg = col(10, mix(28, 48, L), 14);
      G.WT[k] = 0;
      return;
    }
  }
  water(wx, wy, t, r, o, k, true);
};

export function pondStep(_dt: number, t: number): void {
  const me = getPlayer();
  const { WW, H, W } = V;
  const moving = isPlayerMoving();
  const wet = me.y > 0.33 * H && me.x < 0.88 * WW;
  const ivl = moving ? 0.28 : 0.75;
  if (wet && t - lastPlayerRipple > ivl) {
    lastPlayerRipple = t;
    ripples.push({ x: me.x, y: me.y, t, life: moving ? 2 : 2.8, sp: moving ? 0.16 : 0.1, n: moving ? 2 : 3 });
  }
  if (t - rainT > 0.45) {
    rainT = t;
    ripples.push({ x: getCamX() + Math.random() * W, y: (0.4 + Math.random() * 0.55) * H, t, life: 1.4, sp: 0.08, n: 1 });
  }
  if (ripples.length > 40) ripples.splice(0, ripples.length - 40);
  ripples = ripples.filter((q) => t - q.t < q.life);
}

export function pondDoorSign(): void {
  doorSign(0.93 * V.WW - getCamX(), 0.27 * V.H);
}

export function pondDoorBox(camX: number): [number, number, number, number] {
  return [0.9 * V.WW - camX, 0.25 * V.H, 0.96 * V.WW - camX, 0.68 * V.H];
}

export function createRock(r: number, m: number): WorldObject {
  return {
    x: 0,
    y: 0,
    refl: true,
    draw: (sx, sy) => {
      const rc: RGB = m > 0.66 ? [150, 190, 130] : m > 0.33 ? [205, 190, 170] : [180, 188, 205];
      const rr = r * V.U * 1.5;
      return outlined(() => ball(sx, sy - rr * 0.6, rr, rc, " .:-=+*#%@", 0.95), [90, 95, 110]);
    },
  };
}

export const POND_TREES: readonly (readonly [number, number])[] = [
  [0.05, 0.27],
  [0.17, 0.25],
  [0.38, 0.26],
  [0.57, 0.24],
  [0.75, 0.27],
];

export const POND_ROCKS: readonly (readonly [number, number, number])[] = [
  [0.03, 0.34, 0.035],
  [0.08, 0.33, 0.04],
  [0.12, 0.355, 0.022],
  [0.21, 0.345, 0.028],
  [0.27, 0.34, 0.03],
  [0.31, 0.36, 0.018],
  [0.4, 0.355, 0.024],
  [0.45, 0.33, 0.035],
  [0.49, 0.36, 0.02],
  [0.59, 0.35, 0.026],
  [0.66, 0.34, 0.03],
  [0.7, 0.36, 0.02],
  [0.77, 0.345, 0.032],
  [0.84, 0.36, 0.045],
  [0.87, 0.38, 0.025],
  [0.86, 0.74, 0.035],
  [0.22, 0.9, 0.03],
  [0.09, 0.6, 0.028],
  [0.36, 0.66, 0.022],
  [0.56, 0.95, 0.03],
  [0.73, 0.92, 0.026],
  [0.92, 0.9, 0.04],
  [0.25, 0.62, 0.018],
];
