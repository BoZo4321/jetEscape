import type { ShaderOut } from "../engine";
import { G, put } from "../engine/grid";
import { fr } from "../engine/math";
import { RS } from "../game/state";

export function doorWall(
  X: number,
  Y: number,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  t: number,
  o: ShaderOut,
): boolean {
  const p = (X - x0) / (x1 - x0);
  const q = (Y - y0) / (y1 - y0);
  const fc = RS.doorOpen ? [90, 255, 170] : [255, 200, 90];
  if (p < 0.06 || p > 0.94 || q < 0.05) {
    o.c = q < 0.05 ? "=" : "#";
    o.r = fc[0]!;
    o.g = fc[1]!;
    o.b = fc[2]!;
    o.bg = "#000";
    return true;
  }
  if (RS.doorOpen) {
    const g = 0.55 + 0.45 * Math.sin(t * 3 - q * 6);
    o.c = g > 0.8 ? "#" : g > 0.6 ? "+" : ":";
    o.r = 60 * g;
    o.g = 255 * g;
    o.b = 170 * g;
    o.bg = "#03200f";
    return true;
  }
  const inP = Math.abs(p - 0.5) < 0.32 && ((q > 0.12 && q < 0.46) || (q > 0.56 && q < 0.9));
  const edgeP =
    inP &&
    (Math.abs(Math.abs(p - 0.5) - 0.32) < 0.07 ||
      Math.abs(q - 0.12) < 0.03 ||
      Math.abs(q - 0.46) < 0.03 ||
      Math.abs(q - 0.56) < 0.03 ||
      Math.abs(q - 0.9) < 0.03);
  if (p > 0.76 && p < 0.9 && Math.abs(q - 0.52) < 0.035) {
    o.c = "@";
    o.r = 255;
    o.g = 220;
    o.b = 90;
    o.bg = "#2a1a08";
    return true;
  }
  if (edgeP) {
    o.c = Math.abs(Math.abs(p - 0.5) - 0.32) < 0.07 ? "|" : "-";
    o.r = 240;
    o.g = 180;
    o.b = 110;
    o.bg = "#3a2210";
    return true;
  }
  o.c = inP && fr(p * 7) < 0.2 ? "|" : " ";
  o.r = 200;
  o.g = 130;
  o.b = 75;
  o.bg = inP ? "#2e1a0c" : "#4a2c14";
  return true;
}

export function doorSign(sx: number, sy: number): void {
  const open = RS.doorOpen;
  const txt = open ? " EXIT " : " LOCKED ";
  const i0 = Math.floor(sx / G.cw) - Math.floor(txt.length / 2);
  const j = Math.floor(sy / G.chh);
  for (let n = 0; n < txt.length; n++)
    put(i0 + n, j, txt[n]!, open ? 90 : 255, open ? 255 : 90, open ? 170 : 110, open ? "#062a18" : "#2a0610");
}
