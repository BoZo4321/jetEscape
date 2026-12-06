/**
 * Pure helpers of the booth launcher (scripts/start.mjs) and its watchdog, kept apart so they can be tested.
 * Plain Node, no packages.
 */
import { spawnSync } from "node:child_process";

const LOCKED = /\b(EPERM|EBUSY|EACCES)\b|operation not permitted|resource busy or locked/i;
const NETWORK = /\b(ENOTFOUND|EAI_AGAIN|ETIMEDOUT|ECONNRESET|ECONNREFUSED|ENETUNREACH|ERR_SOCKET_TIMEOUT)\b/;

/**
 * Why `npm ci` failed, from its output, as a message for the stand operator:
 * a locked file (old server still running), no internet, or npm's own error lines.
 */
export function npmFailureReason(lines, platform = process.platform) {
  const errorLines = lines.map((l) => l.trim()).filter((l) => /^npm (ERR!|error)/.test(l));
  const firstMatch = (re) => lines.find((l) => re.test(l))?.trim();
  const locked = firstMatch(LOCKED);
  if (locked) {
    const howTo =
      platform === "win32"
        ? "Zatvori stare prozore pokretača, ili u Task Manager-u (Ctrl+Shift+Esc) završi sve procese „Node.js JavaScript Runtime” (node.exe), pa pokreni ponovo."
        : "Zatvori stare prozore pokretača, ili ugasi stare node procese (Activity Monitor ili `pkill node`), pa pokreni ponovo.";
    return `npm ci nije uspeo: fajl je zaključan, najčešće ga drži stari server koji je ostao da radi.\n   ${locked}\n${howTo}`;
  }
  const network = firstMatch(NETWORK);
  if (network) return `npm ci nije uspeo: nema internet konekcije (treba za preuzimanje paketa).\n   ${network}`;
  const detail = errorLines.slice(0, 6).join("\n   ");
  return `npm ci nije uspeo.${detail ? `\n   ${detail}` : ""}`;
}

/** True while a process with this PID exists. */
export function isAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err?.code === "EPERM"; // exists, but belongs to someone else
  }
}

/**
 * Kills a process and everything it started, synchronously (safe in an exit handler).
 * On Windows `child.kill()` ends only the process itself (e.g. cmd.exe, not npm under it).
 */
export function killTree(pid, platform = process.platform) {
  if (!Number.isInteger(pid) || pid <= 0) return;
  if (platform === "win32") {
    spawnSync("taskkill", ["/pid", String(pid), "/T", "/F"], { stdio: "ignore", windowsHide: true });
    return;
  }
  try {
    process.kill(pid, "SIGTERM");
  } catch {
    // already gone
  }
}
