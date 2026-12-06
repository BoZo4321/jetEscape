import { G, putPx } from "./grid";
import { cl } from "./math";
import { V, canvasRect, draw, initCanvas, resize, scramble } from "./render";

export { V, scramble } from "./render";
export { put, putPx } from "./grid";

export interface ShaderOut {
  c: string;
  r: number;
  g: number;
  b: number;
  bg: string | null;
}

export type RoomShader = (
  X: number,
  Y: number,
  wx: number,
  wy: number,
  t: number,
  r: number,
  o: ShaderOut,
  k: number,
  i: number,
  j: number,
) => void;

export interface WorldObject {
  x: number;
  y: number;
  refl?: boolean;
  draw(sx: number, sy: number, t: number): number[] | void;
}

export interface Camera {
  x: number;
  W: number;
  H: number;
  U: number;
  WW: number;
  cw: number;
  chh: number;
}

export type TapHandler = (wx: number, wy: number) => boolean | void;
export type PlayerDraw = (sx: number, sy: number, p: Readonly<Mover>, t: number) => void;
export type StepHandler = (dt: number, t: number) => void;
export type GroundCellHandler = (wx: number, wy: number, t: number, o: ShaderOut) => boolean;
export type FrameHandler = (t: number, dt: number) => void;
export type AfterGridHandler = (ctx: CanvasRenderingContext2D, U: number) => void;

export interface Mover {
  x: number;
  y: number;
  tx: number;
  ty: number;
  ph: number;
  dir: number;
}

const emptyShader: RoomShader = (_X, _Y, _wx, _wy, _t, _r, o) => {
  o.c = " ";
};

let shader: RoomShader = emptyShader;
let minY = 0;
let objs: WorldObject[] = [];
let camX = 0;
let me: Mover = { x: 0, y: 0, tx: 0, ty: 0, ph: 0, dir: 1 };
const taps: TapHandler[] = [];
const steps: StepHandler[] = [];
const afterGrid: AfterGridHandler[] = [];
const groundCells: GroundCellHandler[] = [];
const afterGround: FrameHandler[] = [];
const beforeDraw: FrameHandler[] = [];
let lastFrame = 0;
const PROTO_FPS = 30;
const defaultPlayerDraw: PlayerDraw = (sx, sy) => putPx(sx, sy, "@", 255, 255, 255);
let playerDraw: PlayerDraw = defaultPlayerDraw;
let started = false;
let last = 0;

export function setRoomShader(fn: RoomShader, roomMinY = 0): void {
  shader = fn;
  minY = roomMinY;
}

export function addObjects(list: readonly WorldObject[]): void {
  objs.push(...list);
}

export function clearObjects(): void {
  objs = [];
}

export function getCamera(): Camera {
  return { x: camX, W: V.W, H: V.H, U: V.U, WW: V.WW, cw: G.cw, chh: G.chh };
}

function subscribe<T>(list: T[], cb: T): () => void {
  list.push(cb);
  return () => {
    const n = list.indexOf(cb);
    if (n >= 0) list.splice(n, 1);
  };
}

export function onTap(cb: TapHandler): () => void {
  return subscribe(taps, cb);
}

export function onStep(cb: StepHandler): () => void {
  return subscribe(steps, cb);
}

export function onGroundCell(cb: GroundCellHandler): () => void {
  return subscribe(groundCells, cb);
}

export function onAfterGround(cb: FrameHandler): () => void {
  return subscribe(afterGround, cb);
}

export function onBeforeDraw(cb: FrameHandler): () => void {
  return subscribe(beforeDraw, cb);
}

export function getCamX(): number {
  return camX;
}

export function onAfterGrid(cb: AfterGridHandler): () => void {
  return subscribe(afterGrid, cb);
}

export function setPlayerDraw(fn: PlayerDraw | null): void {
  playerDraw = fn ?? defaultPlayerDraw;
}

export function getPlayer(): Readonly<Mover> {
  return me;
}

export function setPlayerTarget(x: number, y: number): void {
  me.tx = x;
  me.ty = y;
}

export function isPlayerMoving(): boolean {
  return Math.hypot(me.tx - me.x, me.ty - me.y) >= 2;
}

export function resetPlayer(): void {
  me = { x: 0.05 * V.WW, y: 0.72 * V.H, tx: 0.05 * V.WW, ty: 0.72 * V.H, ph: 0, dir: 1 };
  camX = 0;
  scramble(1);
}

function onResize(): void {
  const fx = me.x / (V.WW || 1);
  const fy = me.y / (V.H || 1);
  resize();
  camX = cl(me.x - V.W * 0.4, 0, V.WW - V.W);
  me.x = fx * V.WW;
  me.y = fy * V.H;
  me.tx = me.x;
  me.ty = me.y;
}

export function mv(o: Mover, sp: number, dt: number): boolean {
  const dx = o.tx - o.x;
  const dy = o.ty - o.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) return false;
  const s = Math.min(d, sp * dt);
  o.x += (dx / d) * s;
  o.y += (dy / d) * s;
  o.ph += dt * 10;
  if (Math.abs(dx) > 1) o.dir = dx > 0 ? 1 : -1;
  return true;
}

function step(dt: number, t: number): void {
  const moving = mv(me, 0.38 * V.U, dt);
  if (!moving) me.ph *= 0.8;
  for (const cb of steps) cb(dt, t);
}

function frame(now: number): void {
  const t = now / 1000;
  const fdt = lastFrame ? Math.min(0.1, (now - lastFrame) / 1000) : 1 / 30;
  lastFrame = now;
  const k = fdt * PROTO_FPS;
  const { W, H, U, WW } = V;
  camX += (cl(me.x - W * 0.42, 0, WW - W) - camX) * (1 - Math.pow(0.9, k));
  const { N, cols, rows, cw, chh, rnd, BC, BR, BG, BB, BK, WT, OB } = G;
  BC.fill(" ");
  BK.fill(null);
  WT.fill(0);
  OB.fill(0);
  const O: ShaderOut = { c: " ", r: 0, g: 0, b: 0, bg: null };
  for (let k = 0; k < N; k++) {
    const i = k % cols;
    const j = (k / cols) | 0;
    const wx = camX + (i + 0.5) * cw;
    const wy = (j + 0.5) * chh;
    O.c = " ";
    O.bg = null;
    shader(wx / WW, wy / H, wx, wy, t, rnd[k]!, O, k, i, j);
    let dim = O.bg ? 1 : 0.82;
    for (const cb of groundCells)
      if (cb(wx, wy, t, O)) {
        dim = 1;
        break;
      }
    BC[k] = O.c;
    BR[k] = O.r * dim;
    BG[k] = O.g * dim;
    BB[k] = O.b * dim;
    BK[k] = O.bg;
  }
  for (const cb of afterGround) cb(t, fdt);
  if (V.trans < 0.5) {
    const list: { o: WorldObject | null; y: number }[] = objs.map((o) => ({ o, y: o.y }));
    list.push({ o: null, y: me.y });
    list.sort((p, q) => p.y - q.y);
    const refl: [number[], number][] = [];
    for (const it of list) {
      const x = it.o ? it.o.x : me.x;
      const sx = x - camX;
      const sy = it.y;
      if (sx < -0.4 * U || sx > W + 0.4 * U) continue;
      if (it.o) {
        const set = it.o.draw(sx, sy, t);
        if (it.o.refl && set) refl.push([set, sy]);
      } else playerDraw(sx, sy, me, t);
    }
    for (const [set, by] of refl) {
      const jb = Math.floor(by / chh);
      for (const k of set) {
        const i = k % cols;
        const j = (k / cols) | 0;
        if (j > jb) continue;
        const j2 = 2 * jb - j + 1;
        const i2 = i + Math.round(Math.sin(t * 3 + j * 0.7) * 0.7);
        if (j2 < 0 || j2 >= rows || i2 < 0 || i2 >= cols) continue;
        const k2 = j2 * cols + i2;
        if (!WT[k2] || OB[k2]) continue;
        const fade = 1 - cl((j2 - jb) / (rows * 0.35));
        if (BC[k] === " ") continue;
        BC[k2] = BC[k]!;
        BR[k2] = BR[k]! * 0.35 * fade + 15;
        BG[k2] = BG[k]! * 0.4 * fade + 25;
        BB[k2] = BB[k]! * 0.5 * fade + 45;
        BK[k2] = null;
      }
    }
  }
  for (const cb of beforeDraw) cb(t, fdt);
  draw(runAfterGrid, k);
}

function runAfterGrid(ctx: CanvasRenderingContext2D, U: number): void {
  for (const cb of afterGrid) cb(ctx, U);
}

function loop(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  step(dt, now / 1000);
  frame(now);
  requestAnimationFrame(loop);
}

function byId<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id}`);
  return el as T;
}

export function start(): void {
  if (started) return;
  started = true;
  const stage = byId<HTMLElement>("stage");
  initCanvas(stage, byId<HTMLCanvasElement>("c"), byId<HTMLCanvasElement>("g"));
  resize();
  resetPlayer();
  stage.addEventListener("pointerdown", (e) => {
    const r = canvasRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const wx = camX + x;
    for (const cb of taps) if (cb(wx, y) === true) return;
    me.tx = cl(wx, 0.02 * V.WW, 0.97 * V.WW);
    me.ty = cl(y, minY * V.H, 0.95 * V.H);
  });
  new ResizeObserver(onResize).observe(stage);
  void (document.fonts ? document.fonts.ready : Promise.resolve()).then(onResize);
  last = performance.now();
  requestAnimationFrame(loop);
}

