import { G } from "../engine/grid";
import { SPR, type SpriteKey } from "./loader";

export type Px = [number, number, number] | null;

export interface PixelImage {
  w: number;
  h: number;
  px: Px[];
  walk?: PixelImage[];
  cv?: HTMLCanvasElement;
}

interface PxItem {
  P: PixelImage;
  x: number;
  y: number;
  flip: boolean;
  ghost: boolean;
  clip: number | null;
}

interface FnItem {
  y: number;
  clip: number | null;
  fn: (ctx: CanvasRenderingContext2D) => void;
}

type QueueItem = PxItem | FnItem;

let SPQ: QueueItem[] = [];

function context2d(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const x = c.getContext("2d");
  if (!x) throw new Error("Canvas 2D is not supported");
  return x;
}

export function pixGrid(k: SpriteKey, hpx: number, sq?: boolean): PixelImage | null {
  const M = SPR[k];
  if (!M) return null;
  const key = "p" + hpx + ":" + G.cw + ":" + G.chh + (sq ? "s" : "");
  const hit = M.cache.get(key);
  if (hit) return hit;
  const img = M.img;
  const asp = sq ? 1 : G.chh / 2 / G.cw;
  const w = Math.max(4, Math.round(((hpx * img.width) / img.height) * asp));
  const h = hpx;
  const S = 4;
  const c2 = document.createElement("canvas");
  c2.width = w * S;
  c2.height = h * S;
  const x2 = context2d(c2);
  x2.imageSmoothingEnabled = false;
  x2.drawImage(img, 0, 0, w * S, h * S);
  const d = x2.getImageData(0, 0, w * S, h * S).data;
  const px: Px[] = [];
  const W2 = w * S;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const bk = new Map<number, [number, number, number, number]>();
      let op = 0;
      let best: [number, number, number, number] | null = null;
      let bc = 0;
      for (let v = 0; v < S; v++)
        for (let u = 0; u < S; u++) {
          const p = ((y * S + v) * W2 + x * S + u) * 4;
          if (d[p + 3]! < 120) continue;
          op++;
          const r = d[p]!;
          const g = d[p + 1]!;
          const b = d[p + 2]!;
          const key2 = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
          let e = bk.get(key2);
          if (!e) {
            e = [0, 0, 0, 0];
            bk.set(key2, e);
          }
          e[0]++;
          e[1] += r;
          e[2] += g;
          e[3] += b;
          if (e[0] > bc) {
            bc = e[0];
            best = e;
          }
        }
      px.push(
        op < S * S * 0.45 || !best
          ? null
          : [
              Math.min(255, (best[1] / best[0]) * 1.1 + 8),
              Math.min(255, (best[2] / best[0]) * 1.1 + 8),
              Math.min(255, (best[3] / best[0]) * 1.1 + 10),
            ],
      );
    }
  const out: PixelImage = { w, h, px };
  M.cache.set(key, out);
  return out;
}

export function walkFrames(P: PixelImage): PixelImage[] {
  if (P.walk) return P.walk;
  const { w, h, px } = P;
  let sx = 0;
  let n = 0;
  let mn = w;
  let mx = 0;
  for (let y = h - 3; y < h; y++)
    for (let x = 0; x < w; x++)
      if (px[y * w + x]) {
        sx += x;
        n++;
        mn = Math.min(mn, x);
        mx = Math.max(mx, x);
      }
  const split = n ? Math.round(sx / n) : w >> 1;
  const knee = Math.round(h * 0.82);
  const lo = mn - 1;
  const hi = mx + 1;
  const mk = (lift: readonly [number, number], fwd: readonly [number, number], body: number): PixelImage => {
    const o = new Array<Px>(w * h).fill(null);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const p = px[y * w + x];
        if (!p) continue;
        const leg = y >= knee && x >= lo && x <= hi;
        const side = x < split ? 0 : 1;
        let ny = y;
        let nx = x;
        if (leg) {
          if (lift[side]) ny -= lift[side];
          nx += fwd[side];
        } else ny -= body;
        if (ny >= 0 && ny < h && nx >= 0 && nx < w) o[ny * w + nx] = p;
      }
    return { w, h, px: o };
  };
  return (P.walk = [P, mk([2, 0], [1, -1], 1), P, mk([0, 2], [-1, 1], 1)]);
}

export function nativePx(k: SpriteKey): PixelImage | null {
  const M = SPR[k];
  if (!M) return null;
  if (M.nat) return M.nat;
  const img = M.img;
  const w = img.width;
  const h = img.height;
  const c2 = document.createElement("canvas");
  c2.width = w;
  c2.height = h;
  const x2 = context2d(c2);
  x2.drawImage(img, 0, 0);
  const d = x2.getImageData(0, 0, w, h).data;
  const px: Px[] = [];
  for (let q = 0; q < w * h; q++) px.push(d[q * 4 + 3]! < 120 ? null : [d[q * 4]!, d[q * 4 + 1]!, d[q * 4 + 2]!]);
  return (M.nat = { w, h, px });
}

export function pxCanvas(P: PixelImage): HTMLCanvasElement {
  if (P.cv) return P.cv;
  const c2 = document.createElement("canvas");
  c2.width = P.w + 2;
  c2.height = P.h + 2;
  const x2 = context2d(c2);
  const id = x2.createImageData(P.w + 2, P.h + 2);
  const at = (x: number, y: number): Px => (x >= 0 && y >= 0 && x < P.w && y < P.h ? P.px[y * P.w + x]! : null);
  for (let y = -1; y <= P.h; y++)
    for (let x = -1; x <= P.w; x++) {
      const p = at(x, y);
      const q = ((y + 1) * (P.w + 2) + x + 1) * 4;
      if (p) {
        id.data[q] = p[0];
        id.data[q + 1] = p[1];
        id.data[q + 2] = p[2];
        id.data[q + 3] = 255;
      } else if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) {
        id.data[q] = 6;
        id.data[q + 1] = 6;
        id.data[q + 2] = 10;
        id.data[q + 3] = 230;
      }
    }
  x2.putImageData(id, 0, 0);
  return (P.cv = c2);
}

export function queuePx(P: PixelImage, x: number, y: number, flip: boolean, ghost: boolean, clip: number | null = null): void {
  SPQ.push({ P, x, y, flip, ghost, clip });
}

export function queueFn(y: number, fn: (ctx: CanvasRenderingContext2D) => void, clip: number | null = null): void {
  SPQ.push({ y, fn, clip });
}

export function pixelSize(U: number): number {
  return Math.max(2, Math.round(U * 0.005));
}

export function flushPx(ctx: CanvasRenderingContext2D, U: number): void {
  const ps = pixelSize(U);
  SPQ.sort((a, b) => a.y - b.y);
  ctx.imageSmoothingEnabled = false;
  for (const q of SPQ) {
    if (q.clip != null) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(-1e4, -1e4, 2e4, q.clip + 1e4);
      ctx.clip();
    }
    if ("fn" in q) {
      q.fn(ctx);
      if (q.clip != null) ctx.restore();
      continue;
    }
    const cv2 = pxCanvas(q.P);
    const w = cv2.width * ps;
    const h = cv2.height * ps;
    const x = Math.round(q.x - w / 2);
    const y = Math.round(q.y - h + ps);
    ctx.save();
    if (q.ghost) ctx.globalAlpha = 0.5;
    if (q.flip) {
      ctx.translate(x + w, y);
      ctx.scale(-1, 1);
      ctx.drawImage(cv2, 0, 0, w, h);
    } else ctx.drawImage(cv2, x, y, w, h);
    ctx.restore();
    if (q.clip != null) ctx.restore();
  }
  SPQ = [];
}
