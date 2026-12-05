import { addObjects, getPlayer, onAfterGrid, setPlayerDraw, setRoomShader, start } from "./engine";
import { G } from "./engine/grid";
import { dense, mix, nz } from "./engine/math";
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

const me = getPlayer();
const kodee = createKodee(me.x + 16 * G.cw, me.y);
addObjects([kodee]);
followPlayer(kodee);
