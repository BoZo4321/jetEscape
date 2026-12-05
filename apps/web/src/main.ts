import { V, addObjects, onAfterGrid, onAfterGround, onBeforeDraw, onStep, setPlayerDraw, setRoomShader, start } from "./engine";
import { createPlant, officeDoorSign, officeGround } from "./rooms/office";
import { particles } from "./rooms/particles";
import { computerRings, createComputer } from "./sprites/computer";
import { loadSprites } from "./sprites/loader";
import { flushPx } from "./sprites/pixels";
import { drawSamurai } from "./sprites/samurai";

loadSprites();
setPlayerDraw(drawSamurai);
onAfterGrid(flushPx);
setRoomShader(officeGround, 0.36);

start();

const pc = createComputer(0.5 * V.WW, 0.56 * V.H, -1);
const plants: [number, number, ReturnType<typeof createPlant>][] = (
  [
    [0.06, 0.4, 1.1],
    [0.83, 0.42, 0.9],
    [0.24, 0.36, 0.7],
  ] as const
).map(([X, Y, s]) => [X, Y, createPlant(X * V.WW, Y * V.H, s)]);
onStep(() => {
  pc.x = 0.5 * V.WW;
  pc.y = 0.56 * V.H;
  for (const [X, Y, p] of plants) {
    p.x = X * V.WW;
    p.y = Y * V.H;
  }
});
computerRings([pc]);
addObjects([pc, ...plants.map(([, , p]) => p)]);
onAfterGround(officeDoorSign);
onBeforeDraw((t, dt) => particles(t, dt, "dust"));
