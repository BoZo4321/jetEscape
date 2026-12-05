import { beforeEach, describe, expect, it } from "vitest";
import { G, allocGrid, outlined, put } from "../../../apps/web/src/engine/grid";

const snapshot = () => ({
  BC: G.BC.join(""),
  BR: Array.from(G.BR),
  BG: Array.from(G.BG),
  BB: Array.from(G.BB),
  BK: G.BK.slice(),
  OB: Array.from(G.OB),
});

describe("grid put()", () => {
  beforeEach(() => {
    allocGrid(10, 5, 6, 7);
    G.clipJ = -1;
    G.drawingObj = false;
    G.capSet = null;
    G.cap = null;
  });

  it("ignores out-of-bounds cells", () => {
    const before = snapshot();
    put(-1, 0, "#", 255, 255, 255, "#000");
    put(0, -1, "#", 255, 255, 255, "#000");
    put(10, 0, "#", 255, 255, 255, "#000");
    put(0, 5, "#", 255, 255, 255, "#000");
    put(10, 5, "#", 255, 255, 255, "#000");
    expect(snapshot()).toEqual(before);
  });

  it("writes char, color and background into the buffers", () => {
    put(2, 3, "@", 10, 20, 30, "#123");
    const k = 3 * 10 + 2;
    expect(G.BC[k]).toBe("@");
    expect(G.BR[k]).toBe(10);
    expect(G.BG[k]).toBe(20);
    expect(G.BB[k]).toBe(30);
    expect(G.BK[k]).toBe("#123");
    expect(G.BC.filter((c) => c !== " ")).toHaveLength(1);
  });

  it("stores null background when none is given and clamps color", () => {
    put(0, 0, "x", 300, -5, 127.6);
    expect(G.BK[0]).toBeNull();
    expect([G.BR[0], G.BG[0], G.BB[0]]).toEqual([255, 0, 128]);
  });

  it("writes the last cell of the grid", () => {
    put(9, 4, "#", 1, 2, 3);
    expect(G.BC[G.N - 1]).toBe("#");
  });

  it("skips rows below clipJ", () => {
    G.clipJ = 2;
    put(1, 3, "#", 1, 1, 1);
    put(1, 2, "#", 1, 1, 1);
    expect(G.BC[3 * 10 + 1]).toBe(" ");
    expect(G.BC[2 * 10 + 1]).toBe("#");
  });

  it("marks object cells and outlines them", () => {
    const set = outlined(() => put(4, 2, "O", 9, 9, 9), [255, 255, 255]);
    expect(set).toEqual([2 * 10 + 4]);
    expect(G.OB[2 * 10 + 4]).toBe(1);
    expect(G.BC[1 * 10 + 4]).toBe("_");
    expect(G.BC[2 * 10 + 3]).toBe("|");
    expect(G.BC[1 * 10 + 3]).toBe(".");
    expect(G.BK[1 * 10 + 4]).toBe("#000");
  });
});
