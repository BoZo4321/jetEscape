import { putPx } from "../engine/grid";
import type { SpriteKey } from "./loader";
import { nativePx, queuePx, walkFrames } from "./pixels";

export interface SamuraiState {
  x: number;
  y: number;
  tx: number;
  ty: number;
  ph: number;
  dir: number;
}

const IDLE: readonly SpriteKey[] = ["s2_0", "s2_1", "s2_2", "s2_3", "s2_4"];

export function drawSamurai(sx: number, sy: number, o: Readonly<SamuraiState>, t: number, clip: number | null = null): void {
  const moving = Math.abs(o.tx - o.x) + Math.abs(o.ty - o.y) > 3;
  const P = nativePx("s2_0");
  if (!P) {
    putPx(sx, sy, "@", 255, 255, 255);
    return;
  }
  const frame = moving
    ? walkFrames(P)[Math.floor((o.ph || 0) / 2.2) % 4]!
    : nativePx(IDLE[Math.floor((t || 0) * 7) % 5]!) || P;
  queuePx(frame, sx, sy, (o.dir || 1) < 0, false, clip);
}
