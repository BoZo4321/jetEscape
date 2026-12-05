import { onAfterGrid, setPlayerDraw, start } from "./engine";
import { build, initRooms } from "./game/rooms";
import { loadSprites } from "./sprites/loader";
import { flushPx } from "./sprites/pixels";
import { drawSamurai } from "./sprites/samurai";

loadSprites();
setPlayerDraw(drawSamurai);
onAfterGrid(flushPx);

start();
initRooms();
build(0);
