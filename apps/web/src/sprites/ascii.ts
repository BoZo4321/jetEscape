import { G, put, type Glyph } from "../engine/grid";
import { col, dense, fr } from "../engine/math";
import { SPR, type SpriteKey } from "./loader";

export interface AsciiGrid {
  w: number;
  h: number;
  cells: (Glyph | null)[];
}

export function spriteGrid(k: SpriteKey, rowsN: number): AsciiGrid | null {
  const M = SPR[k];
  if (!M) return null;
  const key = rowsN + ":" + G.cw;
  const hit = M.grid.get(key);
  if (hit) return hit;
  const img = M.img;
  const h2 = rowsN;
  const w2 = Math.max(4, Math.round(((h2 * img.width) / img.height) * (G.chh / G.cw)));
  const SX = 4;
  const SY = 8;
  const c2 = document.createElement("canvas");
  c2.width = w2 * SX;
  c2.height = h2 * SY;
  const x2 = c2.getContext("2d");
  if (!x2) return null;
  x2.imageSmoothingQuality = "high";
  x2.drawImage(img, 0, 0, c2.width, c2.height);
  const d = x2.getImageData(0, 0, c2.width, c2.height).data;
  const cells: (Glyph | null)[] = [];
  const logo = k === "logo";
  for (let j = 0; j < h2; j++)
    for (let i = 0; i < w2; i++) {
      let n = 0;
      let tr = 0;
      let wh = 0;
      let dk = 0;
      let cr = 0;
      let cg = 0;
      let cb = 0;
      let cn = 0;
      for (let v = 0; v < SY; v++)
        for (let u = 0; u < SX; u++) {
          const p = ((j * SY + v) * c2.width + i * SX + u) * 4;
          const r = d[p]!;
          const g = d[p + 1]!;
          const b = d[p + 2]!;
          const al = d[p + 3]!;
          n++;
          if (al < 110) {
            tr++;
            continue;
          }
          const Lm = (r * 0.3 + g * 0.59 + b * 0.11) / 255;
          const sat = Math.max(r, g, b) - Math.min(r, g, b);
          if (Lm > 0.72 && sat < 70) wh++;
          else if (Lm < 0.13) dk++;
          else {
            cr += r;
            cg += g;
            cb += b;
            cn++;
          }
        }
      const op = n - tr;
      if (op < n * 0.4) {
        cells.push(null);
        continue;
      }
      const fw = wh / op;
      const fd = dk / op;
      const fc = cn / op;
      if (fw > (logo ? 0.45 : 0.7)) cells.push(["#", 255, 255, 255, "#dcdce4"]);
      else if (!logo && fw > 0.18 && fd > 0.2) cells.push([fw > 0.45 ? "O" : "o", 255, 255, 255, "#050507"]);
      else if (fw > 0.18 && fc > 0.3) {
        const r = cr / cn;
        const g = cg / cn;
        const b = cb / cn;
        cells.push(["o", 255, 255, 255, col(r * 0.5, g * 0.5, b * 0.5)]);
      } else if (fd > 0.6) cells.push([" ", 0, 0, 0, "#050507"]);
      else {
        const r = cr / Math.max(1, cn);
        const g = cg / Math.max(1, cn);
        const b = cb / Math.max(1, cn);
        const Lm = (r * 0.3 + g * 0.59 + b * 0.11) / 255;
        cells.push(
          fd > 0.3
            ? [
                fr((i * 7 + j * 3) * 0.37) < 0.5 ? "%" : "#",
                Math.min(255, r * 1.25),
                Math.min(255, g * 1.25),
                Math.min(255, b * 1.25),
                "#050507",
              ]
            : [
                dense(0.5 + 0.5 * Lm),
                Math.min(255, r * 1.3),
                Math.min(255, g * 1.3),
                Math.min(255, b * 1.3),
                col(r * 0.55, g * 0.55, b * 0.55),
              ],
        );
      }
    }
  const out: AsciiGrid = { w: w2, h: h2, cells };
  M.grid.set(key, out);
  return out;
}

export function drawSprite(
  k: SpriteKey,
  x: number,
  y: number,
  rowsN: number,
  flip = false,
  dy = 0,
  tint = false,
): boolean {
  const S = spriteGrid(k, rowsN);
  if (!S) return false;
  const i0 = Math.floor(x / G.cw) - (S.w >> 1);
  const j0 = Math.floor(y / G.chh) - S.h + (dy || 0);
  for (let j = 0; j < S.h; j++)
    for (let i = 0; i < S.w; i++) {
      const c = S.cells[j * S.w + (flip ? S.w - 1 - i : i)];
      if (!c) continue;
      if (tint) put(i0 + i, j0 + j, c[0], c[1] * 0.4 + 90, c[2] * 0.4 + 95, c[3] * 0.4 + 130, "#1a1c26");
      else put(i0 + i, j0 + j, c[0], c[1], c[2], c[3], c[4]);
    }
  return true;
}
