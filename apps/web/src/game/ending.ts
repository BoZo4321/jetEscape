import type { Ending } from "@jetescape/shared";
import { V, addObjects, getCamX, getPlayer, isPlayerMoving, mv, onAfterGround, onStep, setPlayerDraw, setPlayerTarget, type Mover } from "../engine";
import { G, ell } from "../engine/grid";
import { CAGE_AT, CS, holeAt } from "../rooms/cave";
import { createKodee, followGap, type Kodee } from "../sprites/kodee";
import { drawSamurai } from "../sprites/samurai";
import { toast } from "../ui/hud";
import { RS } from "./state";

/** Ending sequence after REBOOT (prototype reboot(), drawHole(), cage sinking, exit walk). */
interface EndingScene {
  mode: Ending | null;
  /** Time the hole opened (survivor / failure). */
  t0: number;
  pet: Kodee | null;
  /** Time the exit was tapped; -1 once the results are scheduled. */
  exiting: number;
  /** How far the player has sunk into the hole (failure). */
  sink: number;
  done: boolean;
}

const ES: EndingScene = { mode: null, t0: 0, pet: null, exiting: 0, sink: 0, done: false };
let onDone: () => void = () => {};
let ready = false;

export function resetEnding(): void {
  ES.mode = null;
  ES.t0 = 0;
  ES.pet = null;
  ES.exiting = 0;
  ES.sink = 0;
  ES.done = false;
}

/** True while the player must not steer: the failure pull-in or the walk out. */
export function endingBlocksInput(): boolean {
  return ES.mode === "system-failure" || ES.exiting !== 0;
}

export function endingActive(): boolean {
  return ES.mode !== null;
}

export function startEnding(mode: Ending, now: number): void {
  ES.mode = mode;
  if (mode === "hero") {
    CS.freed = now;
    toast("System rebooted. The cage opens!");
    return;
  }
  ES.t0 = now;
  CS.sinkT0 = now;
  CS.holeY = holeAt().y;
  toast(mode === "survivor" ? "The floor collapses under the cage…" : "The system crashes. The ground opens…");
}

/** The open cave exit was tapped. Returns false if the walk out already started. */
export function exitCave(now: number): boolean {
  if (ES.exiting) return false;
  ES.exiting = now;
  const me = getPlayer();
  if (ES.pet) {
    ES.pet.tx = me.x - 16 * G.cw;
    ES.pet.ty = me.y;
    toast("Kodee says bye!");
  }
  return true;
}

function finish(delayMs: number): void {
  if (ES.done) return;
  ES.done = true;
  setTimeout(() => onDone(), delayMs);
}

function releaseKodee(): void {
  const x = CAGE_AT.x * V.WW;
  const y = CAGE_AT.y * V.H;
  const k = createKodee(x, y + 0.02 * V.U, "dancing");
  k.tx = x;
  k.ty = y;
  const base = k.draw;
  k.draw = (sx, sy, t) => {
    if (ES.exiting && k.y < 0.3 * V.H) return;
    base(sx, sy, t);
  };
  ES.pet = k;
  CS.petOut = true;
  addObjects([k]);
  toast("Kodee is free! It will follow you.");
}

function step(dt: number, t: number): void {
  if (RS.room !== 3 || ES.mode === null) return;
  const { WW, H, U } = V;
  const me = getPlayer();
  if (CS.freed && !ES.pet && t - CS.freed > 0.9) releaseKodee();
  const pet = ES.pet;
  if (pet) {
    pet.pose = ES.exiting > 0 ? "greeting" : "dancing";
    if (!ES.exiting) {
      const side = pet.x >= me.x ? 1 : -1;
      pet.tx = me.x + side * followGap(pet);
      pet.ty = me.y;
    }
    if (!mv(pet, 0.45 * U, dt)) pet.ph *= 0.8;
  }
  if (ES.exiting > 0) {
    const gT = pet ? 1.6 : 0;
    if (t - ES.exiting > gT && me.ty > 0.25 * H) {
      setPlayerTarget(0.935 * WW, 0.2 * H);
      if (pet) {
        pet.tx = 0.92 * WW;
        pet.ty = 0.22 * H;
      }
    }
    if (t - ES.exiting > gT + 0.3 && ((!isPlayerMoving() && me.y < 0.25 * H) || t - ES.exiting > gT + 6)) {
      ES.exiting = -1;
      finish(500);
    }
  }
  if (ES.mode === "system-failure") {
    const h = holeAt();
    if (t - ES.t0 > 1.4) {
      setPlayerTarget(h.x, h.y);
      if (Math.hypot(me.x - h.x, me.y - h.y) < 0.05 * U) ES.sink += dt * 0.22 * U;
    }
    if (ES.sink > 0.3 * U) finish(400);
  }
}

function drawHole(t: number): void {
  if (RS.room !== 3 || !ES.t0) return;
  const e = t - ES.t0;
  const k = Math.min(1, e / 1.1) * (ES.mode === "system-failure" ? 1 + Math.min(0.6, Math.max(0, e - 1.2) * 0.3) : 1);
  const rw = 0.2 * V.U * k;
  const rh = 0.055 * V.U * k;
  if (rw < 2) return;
  const h = holeAt();
  ell(h.x - getCamX(), h.y, rw, rh, (nx, ny) => {
    const d = Math.hypot(nx, ny);
    const a = Math.atan2(ny, nx);
    const sw = Math.sin(a * 3 + d * 9 - t * 7);
    if (d > 0.86) return ["@", 190, 80, 255, "#1a0628"];
    const L = (1 - d) * 0.25 + 0.12 * (sw * 0.5 + 0.5);
    return [sw > 0.55 ? "*" : sw > 0 ? "~" : d < 0.4 ? " " : ".", 120 * L + 40, 40 * L + 10, 200 * L + 60, "#020004"];
  });
}

function drawPlayer(sx: number, sy: number, p: Readonly<Mover>, t: number): void {
  if (RS.room === 3) {
    if (ES.exiting && p.y < 0.3 * V.H) return;
    if (ES.sink > 0.3 * V.U) return;
    if (ES.sink) {
      drawSamurai(sx, sy + ES.sink, p, t, CS.holeY);
      return;
    }
  }
  drawSamurai(sx, sy, p, t);
}

/** Registers the ending hooks; `done` opens the results screen. */
export function initEnding(done: () => void): void {
  onDone = done;
  if (ready) return;
  ready = true;
  setPlayerDraw(drawPlayer);
  onAfterGround(drawHole);
  onStep(step);
}
