import { V, getCamX } from "../engine";
import { G, put } from "../engine/grid";

export type ParticleFx = "dust" | "fly" | "spark" | "drip";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  l: number;
  c: string;
  col: readonly [number, number, number];
}

const PROTO_FPS = 30;

let parts: Particle[] = [];

export function clearParticles(): void {
  parts = [];
}

function spawn(fx: ParticleFx): Particle {
  const { W, H } = V;
  const p: Particle = { x: getCamX() + Math.random() * W, y: Math.random() * H, vx: 0, vy: 0, l: 1, c: ".", col: [255, 255, 255] };
  if (fx === "dust") {
    p.y = (0.3 + Math.random() * 0.4) * H;
    p.c = ".";
    p.vx = (Math.random() - 0.5) * 5;
    p.vy = 3;
    p.col = [255, 230, 170];
  } else if (fx === "fly") {
    p.c = Math.random() < 0.7 ? "*" : ",";
    p.vx = (Math.random() - 0.5) * 20;
    p.vy = p.c === "," ? 14 : (Math.random() - 0.5) * 20;
    p.col = p.c === "," ? [200, 150, 60] : [255, 235, 100];
  } else if (fx === "spark") {
    p.y = (0.35 + Math.random() * 0.6) * H;
    p.c = Math.random() < 0.5 ? "+" : ".";
    p.col = [210, 255, 255];
  } else {
    p.c = Math.random() < 0.4 ? "|" : ".";
    p.vy = p.c === "|" ? 140 : -8;
    p.y = p.c === "|" ? 0 : Math.random() * H;
    p.col = p.c === "|" ? [90, 200, 255] : Math.random() < 0.5 ? [255, 80, 220] : [90, 240, 255];
  }
  return p;
}

export function particles(t: number, dt: number, fx: ParticleFx): void {
  const k = dt * PROTO_FPS;
  if (parts.length < 90 && Math.random() < 1 - Math.pow(0.4, k)) parts.push(spawn(fx));
  const camX = getCamX();
  const { cols, rows, cw, chh, OB, BK } = G;
  for (const p of parts) {
    p.x += (p.vx / 60) * k;
    p.y += (p.vy / 60) * k;
    p.l -= 0.006 * k;
    const f = Math.max(0, Math.sin(p.l * Math.PI)) * (p.c === "*" ? 0.4 + 0.6 * Math.abs(Math.sin(t * 5 + p.x)) : 1);
    const i = Math.floor((p.x - camX) / cw);
    const j = Math.floor(p.y / chh);
    if (i < 0 || j < 0 || i >= cols || j >= rows || OB[j * cols + i] || BK[j * cols + i]) continue;
    put(i, j, p.c, p.col[0] * f, p.col[1] * f, p.col[2] * f);
  }
  parts = parts.filter((p) => p.l > 0);
}
