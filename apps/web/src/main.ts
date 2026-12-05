import { V, addObjects, getPlayer, onAfterGrid, onStep, setPlayerDraw, setRoomShader, start } from "./engine";
import { G } from "./engine/grid";
import { dense, mix, nz } from "./engine/math";
import { computerRings, createComputer } from "./sprites/computer";
import { createKodee, followPlayer } from "./sprites/kodee";
import { loadSprites } from "./sprites/loader";
import { flushPx } from "./sprites/pixels";
import { drawSamurai } from "./sprites/samurai";

setRoomShader((_X, _Y, wx, wy, _t, r, o) => {
  const L = 0.15 + 0.45 * nz(wx * 0.012, wy * 0.02) + 0.1 * (r - 0.5);
  o.c = dense(L);
  o.r = mix(30, 138, L);
  o.g = mix(34, 147, L);
  o.b = mix(48, 168, L);
});

loadSprites();
setPlayerDraw(drawSamurai);
onAfterGrid(flushPx);

start();

const PC_X = [0.3, 0.5, 0.7];
const PC_Y = 0.5;
const pcs = PC_X.map((fx, q) => createComputer(fx * V.WW, PC_Y * V.H, q));
onStep(() => {
  pcs.forEach((p, n) => {
    p.x = PC_X[n]! * V.WW;
    p.y = PC_Y * V.H;
  });
});
computerRings(pcs);

const me = getPlayer();
const kodee = createKodee(me.x + 16 * G.cw, me.y);
addObjects([...pcs, kodee]);
followPlayer(kodee);
