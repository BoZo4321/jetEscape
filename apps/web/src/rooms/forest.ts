import { V, type RoomShader, type ShaderOut, type WorldObject } from "../engine";
import { G, ball, ell, outlined, rect, sh3 } from "../engine/grid";
import { dense, mix, nz, ss } from "../engine/math";
import { RS } from "../game/state";
import { doorSign } from "./doors";
import { KT, tok } from "./tokens";

export function grass(_X: number, _Y: number, wx: number, wy: number, t: number, r: number, o: ShaderOut, lum = 1): void {
  const gust = ss(0.35, 1, Math.sin(wx * 0.006 - t * 1.4 + wy * 0.003));
  const s = Math.sin(t * 2 + wx * 0.05 + wy * 0.03) * 0.7 + gust * 1.2 + (r - 0.5);
  const n = nz(wx * 0.012, wy * 0.02);
  const L = (0.22 + 0.5 * n + 0.25 * gust) * lum;
  if (r > 0.975) {
    o.c = r > 0.99 ? "*" : ".";
    o.r = 235;
    o.g = 240;
    o.b = 230;
    return;
  }
  o.c = r < 0.55 ? (s > 0.5 ? "/" : s < -0.5 ? "\\" : "|") : r < 0.75 ? (s > 0 ? "/" : "|") : r < 0.88 ? "'" : ",";
  o.r = mix(10, 110, L);
  o.g = mix(45, 210, L) + (r < 0.3 ? 20 : 0);
  o.b = mix(15, 85, L);
}

export const forestGround: RoomShader = (X, Y, wx, wy, t, r, o) => {
  const path = 0.6 + 0.12 * Math.sin(X * 7) + 0.05 * Math.sin(X * 19);
  if (Math.abs(Y - path) < 0.05) {
    const e = Math.abs(Y - path) / 0.05;
    o.c = e > 0.8 ? (r < 0.5 ? "," : "'") : r < 0.3 ? ":" : r < 0.5 ? "." : " ";
    const L = 0.4 + 0.2 * r;
    o.r = mix(60, 170, L);
    o.g = mix(45, 130, L);
    o.b = mix(25, 80, L);
    if (o.c === " ") {
      o.c = ".";
      o.r *= 0.6;
      o.g *= 0.6;
      o.b *= 0.6;
    }
    return;
  }
  const shade = 1 - 0.45 * nz(wx * 0.004 + t * 0.02, wy * 0.006);
  const sh2 = ss(0.55, 0.95, 0.5 + 0.5 * Math.sin((wx * 0.7 - wy) * 0.004 - t * 0.1));
  grass(X, Y, wx, wy, t, r, o, shade * (0.85 + 0.4 * sh2));
  if (r < 0.012) {
    o.c = tok(KT, (r * 9e4) | 0);
    o.r = 180;
    o.g = 240;
    o.b = 160;
  }
};

export interface Tree extends WorldObject {
  s: number;
  ph: number;
}

export function drawTree(x: number, y: number, o: Tree, t: number): void {
  const s = o.s * V.U;
  const sw = Math.sin(t * 0.8 + o.ph) * 0.006 * s;
  ell(x + 0.02 * s, y, 0.12 * s, 0.035 * s, () => [" ", 0, 0, 0, "#030805"]);
  rect(x - 0.025 * s, y - 0.16 * s, x + 0.025 * s, y, (p, q) =>
    sh3([130, 85, 48], 0.35 + 0.55 * Math.sin(p * Math.PI), Math.sin(q * 40 + p * 6) > 0.6 ? "|" : p < 0.2 ? "(" : p > 0.8 ? ")" : ":", 0.15),
  );
  const CROWN: readonly (readonly [number, number, number])[] = [
    [0, -0.25, 0.11],
    [-0.08, -0.19, 0.08],
    [0.08, -0.2, 0.085],
    [0.03, -0.32, 0.075],
    [-0.05, -0.3, 0.07],
  ];
  CROWN.forEach(([dx, dy, rr], n) =>
    ball(x + dx * s + sw, y + dy * s, rr * s, [mix(40, 80, n / 5), mix(150, 200, n / 5), mix(50, 80, n / 5)], " .,:;+*%&@", 0.92),
  );
}

export function createTree(s: number, ph: number, refl = false): Tree {
  const o: Tree = { x: 0, y: 0, s, ph, refl, draw: (sx, sy, t) => outlined(() => drawTree(sx, sy, o, t)) };
  return o;
}

export function createBush(): WorldObject {
  return {
    x: 0,
    y: 0,
    draw: (sx, sy) =>
      outlined(() => {
        const U = V.U;
        for (const [dx, dy, rr] of [
          [0, -0.03, 0.05],
          [0.04, -0.02, 0.04],
          [-0.04, -0.02, 0.04],
        ] as const)
          ball(sx + dx * U, sy + dy * U, rr * U, [60, 170, 80], " .,;+o%@", 0.85);
      }),
  };
}

export interface Hollow extends WorldObject {
  box: [number, number, number, number] | null;
}

function drawHollow(x: number, y: number, t: number): void {
  const s = V.U;
  const w = 0.16 * s;
  const h = 0.38 * s;
  rect(x - w / 2, y - h, x + w / 2, y, (p, q) => {
    const ax = (p - 0.5) / 0.22;
    const ay = (q - 0.62) / 0.3;
    const inH = ax * ax + Math.min(0, ay) * Math.min(0, ay) < 1 && q > 0.32 && q < 0.95 && Math.abs(p - 0.5) < 0.22;
    if (inH) {
      if (RS.doorOpen) {
        const g = 0.6 + 0.4 * Math.sin(t * 3 - q * 8);
        return [g > 0.8 ? "#" : g > 0.6 ? "+" : ":", 255 * g, 190 * g, 80 * g, "#1a0e02"];
      }
      return [" ", 0, 0, 0, "#020101"];
    }
    const rim = Math.abs(ax * ax + Math.min(0, ay) * Math.min(0, ay) - 1) < 0.35 && q > 0.3 && Math.abs(p - 0.5) < 0.3;
    if (rim) return sh3([200, 150, 90], 0.9, "#", 0.2);
    const L = 0.3 + 0.55 * Math.sin(p * Math.PI);
    return sh3([130, 85, 48], L, Math.sin(q * 50 + p * 9) > 0.55 ? "|" : p < 0.12 ? "(" : p > 0.88 ? ")" : dense(L * 0.6), 0.15);
  });
  const CROWN: readonly (readonly [number, number, number])[] = [
    [0, -0.42, 0.12],
    [-0.1, -0.36, 0.09],
    [0.1, -0.37, 0.09],
  ];
  CROWN.forEach(([dx, dy, r], n) => ball(x + dx * s, y + dy * s, r * s, [50, mix(150, 190, n / 3), 60], " .,:;+*%&@", 0.85));
  doorSign(x, y - h - 0.02 * s);
}

export function createHollow(): Hollow {
  const o: Hollow = {
    x: 0,
    y: 0,
    box: null,
    draw: (sx, sy, t) => {
      G.cap = [1e9, 1e9, -1e9, -1e9];
      outlined(() => drawHollow(sx, sy, t), RS.doorOpen ? [255, 200, 90] : null);
      const b = G.cap;
      G.cap = null;
      o.box = b[0] > b[2] ? null : b;
    },
  };
  return o;
}

export const FOREST_TREES: readonly (readonly [number, number])[] = [
  [0.1, 0.3],
  [0.2, 0.88],
  [0.38, 0.26],
  [0.46, 0.92],
  [0.6, 0.3],
  [0.66, 0.9],
  [0.8, 0.28],
  [0.84, 0.92],
  [0.03, 0.95],
];

export const FOREST_BUSHES: readonly (readonly [number, number])[] = [
  [0.25, 0.4],
  [0.55, 0.78],
  [0.75, 0.4],
];
