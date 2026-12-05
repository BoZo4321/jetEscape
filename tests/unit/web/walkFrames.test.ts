import { describe, expect, it } from "vitest";
import { walkFrames, type PixelImage, type Px } from "../../../apps/web/src/sprites/pixels";

const W = 4;
const H = 8;

const image = (): PixelImage => {
  const px: Px[] = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) px.push([x, y, 1]);
  return { w: W, h: H, px };
};

const at = (P: PixelImage, x: number, y: number): Px => P.px[y * W + x] ?? null;

const expected = (src: (x: number, y: number) => [number, number] | null): Px[] => {
  const out: Px[] = [];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const s = src(x, y);
      out.push(s ? [s[0], s[1], 1] : null);
    }
  return out;
};

describe("walkFrames", () => {
  it("returns four frames with the original as frames 0 and 2 and caches them", () => {
    const P = image();
    const f = walkFrames(P);
    expect(f).toHaveLength(4);
    expect(f[0]).toBe(P);
    expect(f[2]).toBe(P);
    expect(walkFrames(P)).toBe(f);
  });

  it("frame 1 lifts the left leg 2px and moves it 1px forward, shifts the right leg back 1px and raises the body 1px", () => {
    const f1 = walkFrames(image())[1]!;
    expect(f1.px).toEqual(
      expected((x, y) => {
        if (y === 5 && x === 1) return [0, 7];
        if (y === 5 && x === 2) return [1, 7];
        if (y <= 5) return [x, y + 1];
        if (y === 7 && x === 1) return [2, 7];
        if (y === 7 && x === 2) return [3, 7];
        return null;
      }),
    );
  });

  it("frame 1 lifts only bottom-18% left-half pixels by 2px; other leg pixels stay level and the body rises 1px", () => {
    const P = image();
    const f1 = walkFrames(P)[1]!;
    const knee = Math.round(H * 0.82);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const p = at(f1, x, y);
        if (!p) continue;
        const [sx, sy] = p;
        const dy = sy - y;
        if (sy >= knee && sx < W / 2) expect(dy).toBe(2);
        else if (sy >= knee) expect(dy).toBe(0);
        else expect(dy).toBe(1);
      }
  });

  it("frame 3 lifts the right leg 2px and moves it 1px forward, shifts the left leg back 1px and raises the body 1px", () => {
    const f3 = walkFrames(image())[3]!;
    expect(f3.px).toEqual(
      expected((x, y) => {
        if (y === 5 && x === 3) return [2, 7];
        if (y <= 5) return [x, y + 1];
        if (y === 7 && x === 0) return [1, 7];
        return null;
      }),
    );
  });
});
