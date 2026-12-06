/**
 * Watchdog of the booth launcher: started detached (no console), so it outlives the launcher
 * window. When the launcher process is gone – window closed with X, crash, Ctrl+C – it kills
 * the processes listed in the PID file (server, tunnel, npm), so nothing keeps running in the
 * background and holding files in node_modules.
 *
 *   node scripts/launcher-watchdog.mjs <launcher pid> <pid file>
 */
import { existsSync, readFileSync, rmSync } from "node:fs";
import { isAlive, killTree } from "./launcher-lib.mjs";

const launcherPid = Number(process.argv[2]);
const pidFile = process.argv[3];
const CHECK_MS = 1000;

const readPids = () => {
  try {
    const pids = JSON.parse(readFileSync(pidFile, "utf8"));
    return Array.isArray(pids) ? pids.filter((p) => Number.isInteger(p) && p > 0) : [];
  } catch {
    return [];
  }
};

if (!Number.isInteger(launcherPid) || !pidFile) process.exit(2);

const timer = setInterval(() => {
  if (isAlive(launcherPid)) return;
  clearInterval(timer);
  // A clean shutdown removes the file itself; otherwise clean up what is left.
  if (existsSync(pidFile)) {
    for (const pid of readPids()) if (isAlive(pid)) killTree(pid);
    rmSync(pidFile, { force: true });
  }
  process.exit(0);
}, CHECK_MS);
