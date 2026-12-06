import {
  V,
  addObjects,
  clearObjects,
  getCamX,
  isPlayerMoving,
  onAfterGround,
  onBeforeDraw,
  onStep,
  onTap,
  resetPlayer,
  setPlayerTarget,
  setRoomShader,
  type RoomShader,
  type WorldObject,
} from "../engine";
import { currentEventId } from "../api/config";
import { G } from "../engine/grid";
import { hash } from "../engine/math";
import { createPlant, officeDoorSign, officeGround } from "../rooms/office";
import { clearParticles, particles, type ParticleFx } from "../rooms/particles";
import { FOREST_BUSHES, FOREST_TREES, createBush, createHollow, createTree, forestGround, type Hollow } from "../rooms/forest";
import { POND_ROCKS, POND_TREES, createRock, pondDoorBox, pondDoorSign, pondGround, pondStep, resetPond } from "../rooms/pond";
import { CAGE_AT, CRYS, caveDoorBox, caveDoorSign, caveGround, createCage, createCrystal, resetCave } from "../rooms/cave";
import { computerRings, createComputer, type Computer } from "../sprites/computer";
import { $, HT } from "../ui/dom";
import { onRoomButton, setActiveRoom, setProgress, setRoomName, setTimer, toast } from "../ui/hud";
import { close, isOpen, pop } from "../ui/popup";
import { CH, KOTLIN, type Challenge } from "./challenges";
import { POSTER_LINES, POSTER_TITLE, WELCOME_LINES, WELCOME_TITLE } from "./office-texts";
import { mgBinary } from "./minigames/binary";
import { mgBug } from "./minigames/bug";
import { mgGit } from "./minigames/git";
import { mgMerge } from "./minigames/merge";
import { mgQuiz } from "./minigames/quiz";
import { mgRegex } from "./minigames/regex";
import { mgStack } from "./minigames/stack";
import { TEST } from "./config";
import { endingActive, endingBlocksInput, exitCave, initEnding, resetEnding } from "./ending";
import { showResults } from "./results";
import { rebootPrompt } from "./reboot";
import { roomIndexOf, run } from "./run";
import { RS } from "./state";

type Box = readonly [number, number, number, number];

interface RoomDef {
  name: string;
  prod: string;
  fx: ParticleFx;
  minY: number;
  ground: RoomShader;
  sign: (() => void) | null;
  doorBox: ((camX: number) => Box | null) | null;
}

export const ROOMS: readonly RoomDef[] = [
  {
    name: "JetBrains office",
    prod: "",
    fx: "dust",
    minY: 0.36,
    ground: officeGround,
    sign: officeDoorSign,
    doorBox: (camX) => [0.9 * V.WW - camX, 0.07 * V.H, 0.97 * V.WW - camX, 0.3 * V.H],
  },
  {
    name: "Forest",
    prod: "IntelliJ IDEA",
    fx: "fly",
    minY: 0.22,
    ground: forestGround,
    sign: null,
    doorBox: () => hollow?.box ?? null,
  },
  { name: "Pond", prod: "PyCharm", fx: "spark", minY: 0.24, ground: pondGround, sign: pondDoorSign, doorBox: pondDoorBox },
  { name: "Cave", prod: "WebStorm", fx: "drip", minY: 0.33, ground: caveGround, sign: caveDoorSign, doorBox: caveDoorBox },
];

export const DOORS: readonly { x: number; y: number }[] = [
  { x: 0.935, y: 0.37 },
  { x: 0.9, y: 0.47 },
  { x: 0.9, y: 0.7 },
  { x: 0.935, y: 0.36 },
];

type Target = { k: "pc"; o: Computer } | { k: "door" } | { k: "poster" };

interface Placed {
  X: number;
  Y: number;
  o: WorldObject;
}

const list = (lines: readonly string[]): string => `<ul>${lines.map((l) => `<li>${HT(l)}</li>`).join("")}</ul>`;
const WELCOME = `${list(WELCOME_LINES)}<button class="go" id="ok">Got it, open the door</button>`;
const POSTER = `${list(POSTER_LINES)}<button class="go" id="posterOk">Close</button>`;

const PCS: Computer[] = [];
let placed: Placed[] = [];
let pending: Target | null = null;
let hollow: Hollow | null = null;
let prevDoor = false;
let prevFinalUnlocked = false;
let ready = false;

function sync(announce = true): void {
  RS.doorOpen = run.isDoorOpen(RS.room);
  RS.roomDone = run.roomProgress(RS.room);
  for (const o of PCS) o.done = run.isComputerDone(RS.room, o.q);
  const finalUnlocked = RS.room === 3 && run.isUnlocked(3, 2);
  if (announce) {
    if (RS.doorOpen && !prevDoor && RS.room > 0 && RS.room < 3) toast("The exit is open.");
    if (finalUnlocked && !prevFinalUnlocked) toast("The final terminal is unlocked.");
  }
  prevDoor = RS.doorOpen;
  prevFinalUnlocked = finalUnlocked;
}

function updHud(): void {
  setProgress(RS.room ? `${RS.roomDone}/3` : "—");
  setTimer(run.activeMs());
}

function openChallenge(o: Computer): void {
  const c = run.computerFor(RS.room, o.q);
  const def = CH[RS.room]?.[o.q];
  if (!c || !def || !run.dispatch({ type: "OPEN_COMPUTER", computerId: c.id })) return;
  mount(def, 0);
}

/** Shows the minigame of a challenge that is already active in the run (opened, or restored). */
function mount(def: Challenge, stage: number): void {
  if (def.t === "final" && stage > 0) mgQuiz(KOTLIN, rebootPrompt);
  else if (def.t === "quiz") mgQuiz(def);
  else if (def.t === "binary") mgBinary(def);
  else if (def.t === "stack") mgStack(def);
  else if (def.t === "regex") mgRegex(def);
  else if (def.t === "merge") mgMerge(def);
  else if (def.t === "bug") mgBug(def);
  else if (def.t === "final") mgGit(def, () => mgQuiz(KOTLIN, rebootPrompt));
}

function approach(t: Target): { x: number; y: number } {
  if (t.k === "pc") return { x: t.o.x + 0.12 * V.U, y: t.o.y + 0.02 * V.U };
  if (t.k === "poster") return { x: POSTER_AT.x * V.WW, y: POSTER_AT.y * V.H };
  const d = DOORS[RS.room]!;
  return { x: d.x * V.WW, y: d.y * V.H };
}

function boxes(): { t: Target; b: Box }[] {
  const out: { t: Target; b: Box }[] = [];
  for (const o of PCS) if (o.box) out.push({ t: { k: "pc", o }, b: o.box });
  const db = ROOMS[RS.room]!.doorBox?.(getCamX());
  if (db) out.push({ t: { k: "door" }, b: db });
  if (RS.room === 0) out.push({ t: { k: "poster" }, b: posterBox(getCamX()) });
  return out;
}

/** The JetBrains poster on the office wall (same area the office shader paints, see rooms/office.ts). */
const POSTER_AT = { x: 0.68, y: 0.38 };
const posterBox = (camX: number): Box => [0.6 * V.WW - camX, 0.05 * V.H, 0.76 * V.WW - camX, 0.25 * V.H];

function poster(): void {
  pop(POSTER_TITLE, POSTER);
  $("posterOk").onclick = () => close();
}

function welcome(o: Computer): void {
  pop(WELCOME_TITLE, WELCOME);
  $("ok").onclick = () => {
    close();
    // The active event may have arrived (or changed) after this run was created.
    if (run.state.eventId !== currentEventId()) run.reset();
    run.dispatch({ type: "START" });
    sync();
    toast("The door is open.");
  };
}

export function use(t: Target): void {
  if (t.k === "poster") {
    poster();
    return;
  }
  if (t.k === "door") {
    if (!RS.doorOpen) {
      toast(RS.room === 3 ? "Locked. Reboot the system first." : "Locked. Finish or skip every computer in this room first.");
      return;
    }
    if (RS.room === 3) {
      exitCave(performance.now() / 1000);
      return;
    }
    if (RS.room > 0) run.dispatch({ type: "EXIT_ROOM" });
    if (RS.room < 3) build(RS.room + 1);
    return;
  }
  const o = t.o;
  if (endingActive()) return;
  if (o.q === -1) {
    welcome(o);
    return;
  }
  if (o.done) {
    // Final terminal done but no reboot yet (e.g. the page was reloaded in between): offer it again.
    if (RS.room === 3 && o.q === 2 && rebootPending()) rebootPrompt();
    else toast("Already done.");
    return;
  }
  if (!run.isUnlocked(RS.room, o.q)) {
    toast("Locked. Finish or skip the other two terminals first.");
    return;
  }
  openChallenge(o);
}

/** Every cave computer is done, but REBOOT has not been pressed yet. */
function rebootPending(): boolean {
  return run.state.phase === "room-exploration" && run.state.ending === null && run.roomProgress(3) === 3 && RS.room === 3;
}

/** Results screen "Play again": fresh run in the office. */
function playAgain(): void {
  run.reset();
  build(0);
}

/**
 * Continues a run restored from the snapshot: the right room, the open challenge open again,
 * feedback closed (it is not timed), REBOOT or the results screen where the run stopped.
 */
export function enterRestoredRun(): void {
  build(Math.max(0, roomIndexOf(run.content, run.state.currentRoom)));
  if (run.state.phase === "challenge-feedback") run.dispatch({ type: "CLOSE_FEEDBACK" });
  sync(false);
  const st = run.state;
  if (st.phase === "challenge-active" && st.activeComputerId !== null) {
    const computer = run.content.computers.find((x) => x.id === st.activeComputerId);
    const def = computer ? CH[RS.room]?.[computer.slot - 1] : undefined;
    if (def) mount(def, st.activeStage ?? 0);
  } else if (st.phase === "ending") {
    showResults(playAgain);
  } else if (rebootPending()) {
    rebootPrompt();
  }
}

export function build(i: number): void {
  RS.room = i;
  pending = null;
  clearParticles();
  resetPond();
  resetEnding();
  clearObjects();
  resetPlayer();
  const def = ROOMS[i]!;
  setRoomShader(def.ground, def.minY);
  placed = [];
  PCS.length = 0;
  hollow = null;
  const at = (X: number, Y: number, o: WorldObject): void => {
    o.x = X * V.WW;
    o.y = Y * V.H;
    placed.push({ X, Y, o });
  };
  if (i === 0) {
    const pc = createComputer(0, 0, -1);
    at(0.5, 0.56, pc);
    PCS.push(pc);
    at(0.06, 0.4, createPlant(0, 0, 1.1));
    at(0.83, 0.42, createPlant(0, 0, 0.9));
    at(0.24, 0.36, createPlant(0, 0, 0.7));
  } else if (i === 1) {
    for (const [q, X] of [0.3, 0.5, 0.7].entries()) {
      const pc = createComputer(0, 0, q);
      at(X, 0.5, pc);
      PCS.push(pc);
    }
    FOREST_TREES.forEach(([X, Y], n) => at(X, Y, createTree(0.55 + 0.2 * hash(n), n)));
    for (const [X, Y] of FOREST_BUSHES) at(X, Y, createBush());
    hollow = createHollow();
    at(0.93, 0.47, hollow);
  } else if (i === 2) {
    for (const [q, X] of [0.3, 0.5, 0.7].entries()) {
      const pc = createComputer(0, 0, q);
      at(X, 0.56, pc);
      PCS.push(pc);
    }
    POND_TREES.forEach(([X, Y], n) => at(X, Y, createTree(0.5 + 0.15 * hash(n), n, true)));
    POND_ROCKS.forEach(([X, Y, r], n) => at(X, Y, createRock(r, hash(n * 3.7))));
  } else if (i === 3) {
    for (const [q, X] of [0.2, 0.37, 0.54].entries()) {
      const pc = createComputer(0, 0, q);
      at(X, 0.6, pc);
      PCS.push(pc);
    }
    at(CAGE_AT.x, CAGE_AT.y, createCage());
    CRYS.forEach(([X, Y, s2, m], n) => at(X, Y + 0.01, createCrystal(m, n, s2)));
  }
  resetCave(PCS);
  sync(false);
  addObjects(placed.map((p) => p.o));
  setRoomName(def.prod ? `Room ${i} · ${def.prod}` : "JetBrains office");
  setActiveRoom(i);
  updHud();
}

export function initRooms(): void {
  if (ready) return;
  ready = true;
  computerRings(PCS);
  onAfterGround(() => ROOMS[RS.room]!.sign?.());
  onBeforeDraw((t, dt) => particles(t, dt, ROOMS[RS.room]!.fx));
  onStep((dt, t) => {
    if (RS.room === 2) pondStep(dt, t);
    for (const p of placed) {
      p.o.x = p.X * V.WW;
      p.o.y = p.Y * V.H;
    }
    sync();
    updHud();
    if (pending && !isPlayerMoving()) {
      const p = pending;
      pending = null;
      use(p);
    }
  });
  initEnding(() => showResults(playAgain));
  onTap((wx, y) => {
    if (isOpen() || endingBlocksInput()) return true;
    const x = wx - getCamX();
    for (const { t, b } of boxes()) {
      const [x0, y0, x1, y1] = b;
      if (x >= x0 - 4 && x <= x1 + 4 && y >= y0 - G.chh * 2 && y <= y1 + 4) {
        pending = t;
        const a = approach(t);
        setPlayerTarget(a.x, a.y);
        return true;
      }
    }
    pending = null;
    return false;
  });
  onRoomButton((i) => {
    close();
    run.startAt(i, TEST);
    build(i);
  });
}
