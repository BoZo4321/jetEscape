import { registerSW } from "virtual:pwa-register";
import { refreshConfig } from "./api/config";
import { startOutbox } from "./api/sync";
import { onAfterGrid, start } from "./engine";
import { pointsToUnits } from "@jetescape/shared";
import { TEST } from "./game/config";
import { snapshots, startPersistence } from "./game/persist";
import { offerResume } from "./game/resume";
import { isResumable } from "./persistence/snapshot";
import { build, initRooms } from "./game/rooms";
import { run } from "./game/run";
import { loadSprites } from "./sprites/loader";
import { flushPx } from "./sprites/pixels";

// Keeps the game on the phone for offline play (production build only; a no-op in dev).
void registerSW({ immediate: true });

loadSprites();
onAfterGrid(flushPx);

// Read the stored run before anything can overwrite it.
const saved = snapshots.load();

start();
initRooms();
build(0);
startPersistence();
if (saved && isResumable(saved.state)) offerResume(saved);
void refreshConfig();
window.addEventListener("online", () => void refreshConfig());
startOutbox();
// Room jump buttons are a test tool: players only see the HUD (room, timer, progress).
if (!TEST) for (const b of document.querySelectorAll<HTMLButtonElement>("[data-room]")) b.hidden = true;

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
