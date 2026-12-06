import { refreshConfig } from "./api/config";
import { startOutbox } from "./api/sync";
import { initBooth } from "./booth/booth";
import { onAfterGrid, start } from "./engine";
import { pointsToUnits } from "@jetescape/shared";
import { TEST } from "./game/config";
import { build, initRooms } from "./game/rooms";
import { run } from "./game/run";
import { loadSprites } from "./sprites/loader";
import { flushPx } from "./sprites/pixels";

loadSprites();
onAfterGrid(flushPx);

start();
initRooms();
build(0);
void refreshConfig();
window.addEventListener("online", () => void refreshConfig());
startOutbox();
initBooth();

declare global {
  interface Window {
    __setScore?: (points: number | null) => boolean;
  }
}

if (TEST) {
  // Test-only: the next REBOOT uses this score for the ending and results. __setScore(null) clears it.
  window.__setScore = (points) => {
    try {
      return run.setScoreOverride(points === null ? null : pointsToUnits(points));
    } catch {
      return false;
    }
  };
}
