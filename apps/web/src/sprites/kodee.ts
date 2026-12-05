import { V, getPlayer, mv, onStep, type WorldObject } from "../engine";
import { G } from "../engine/grid";
import type { KodeePose } from "./loader";
import { nativePx, pixGrid, pixelSize, queuePx } from "./pixels";

export interface Kodee extends WorldObject {
  tx: number;
  ty: number;
  ph: number;
  dir: number;
  pose: KodeePose;
}

const KODEE_ROWS = 28;

function drawKodee(k: Kodee, sx: number, sy: number, t: number): void {
  const P = pixGrid(k.pose, KODEE_ROWS, true);
  if (!P) return;
  const dancing = k.pose === "dancing";
  const fl = dancing ? (Math.abs(k.tx - k.x) > 3 ? k.dir < 0 : Math.sin(t * 3) > 0) : false;
  const ps = pixelSize(V.U);
  queuePx(P, sx, sy - (dancing ? Math.round(Math.abs(Math.sin(t * 5)) * 2) * ps : 0), fl, false);
}

export function createKodee(x: number, y: number, pose: KodeePose = "dancing"): Kodee {
  const k: Kodee = {
    x,
    y,
    tx: x,
    ty: y,
    ph: 0,
    dir: 1,
    pose,
    draw: (sx, sy, t) => drawKodee(k, sx, sy, t),
  };
  return k;
}

export function followGap(k: Kodee): number {
  const ps = pixelSize(V.U);
  const sam = nativePx("s2_0");
  const kod = pixGrid(k.pose, KODEE_ROWS, true);
  const halves = (((sam ? sam.w + 2 : 0) + (kod ? kod.w + 2 : 0)) * ps) / 2;
  return Math.max(16 * G.cw, halves);
}

export function followPlayer(k: Kodee): () => void {
  return onStep((dt) => {
    const me = getPlayer();
    const side = k.x >= me.x ? 1 : -1;
    k.tx = me.x + side * followGap(k);
    k.ty = me.y;
    if (!mv(k, 0.45 * V.U, dt)) k.ph *= 0.8;
  });
}
