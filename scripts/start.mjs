#!/usr/bin/env node
/**
 * Booth launcher: everything needed to run the game on the stand laptop, in one command.
 * Double-click files in the repo root call it (Windows); on macOS: `node scripts/start.mjs [options]`.
 *
 *   (no option)  Cloudflare quick tunnel, admin opens on the public https address
 *   --local      no tunnel (no internet): admin opens on the laptop's LAN IP
 *   --reset      new event (empty leaderboard) before the server starts
 *   --rebuild    always build the game, even when the build looks up to date
 *
 * Plain Node only (no packages). Everything printed also goes to logs/start.log,
 * the current address to ADRESA.txt.
 */
import { spawn } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { networkInterfaces } from "node:os";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { killTree, npmFailureReason } from "./launcher-lib.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = new Set(process.argv.slice(2));
const LOCAL = args.has("--local");
const RESET = args.has("--reset");
const REBUILD = args.has("--rebuild");
const PORT = Number(process.env["PORT"] ?? 8787);
const IS_WIN = process.platform === "win32";
const LOG_FILE = join(ROOT, "logs", "start.log");
const ADDRESS_FILE = join(ROOT, "ADRESA.txt");
// PIDs of everything the launcher started; the watchdog kills them if the launcher dies (window closed with X).
const PID_FILE = join(ROOT, "logs", ".launcher-pids.json");
const DIST = join(ROOT, "apps", "web", "dist");
// Written after a launcher build: a build made any other way (e.g. with test helpers on) is rebuilt.
const BUILD_MARKER = join(DIST, ".booth-build");
const RESTART_DELAY_MS = 3000;
const NODE_TS = [
  "--experimental-strip-types",
  "--disable-warning=ExperimentalWarning",
  "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON",
  "--import",
  "./scripts/ts-loader/register.mjs",
];

let shuttingDown = false;
const children = new Set();

const writePids = () => {
  try {
    writeFileSync(PID_FILE, JSON.stringify([...children].map((c) => c.pid).filter(Boolean)));
  } catch {
    // the watchdog then has nothing to clean up; shutdown() still kills the children
  }
};
/** Every child process goes through here, so shutdown and the watchdog know about it. */
function track(child) {
  children.add(child);
  writePids();
  child.on("close", () => {
    children.delete(child);
    writePids();
  });
  return child;
}

// ---------- logging ----------

mkdirSync(dirname(LOG_FILE), { recursive: true });
const stamp = () => new Date().toISOString().replace("T", " ").slice(0, 19);
const toFile = (text) => {
  try {
    appendFileSync(LOG_FILE, text);
  } catch {
    // the log must never stop the stand
  }
};
const log = (msg = "") => {
  console.log(msg);
  for (const line of String(msg).split("\n")) toFile(`${stamp()}  ${line}\n`);
};
const warn = (msg) => log(`!! ${msg}`);
/** Child output line by line: always to the log, to the console unless `quiet`. */
const pipeLines = (stream, prefix, quiet, onLine) => {
  let rest = "";
  stream.setEncoding("utf8");
  stream.on("data", (chunk) => {
    const lines = (rest + chunk).split(/\r?\n/);
    rest = lines.pop() ?? "";
    for (const line of lines) {
      if (!quiet) console.log(prefix ? `${prefix} ${line}` : line);
      toFile(`${stamp()}  ${prefix ? `${prefix} ` : ""}${line}\n`);
      onLine?.(line);
    }
  });
};

const waitForEnter = () =>
  new Promise((resolve) => {
    if (!process.stdin.isTTY) return resolve();
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    rl.question("\nPritisni Enter za izlaz... ", () => {
      rl.close();
      resolve();
    });
  });

/** Stops everything; after an error waits for Enter so the window does not just vanish. */
async function fail(msg) {
  warn(msg);
  log(`Detalji: ${LOG_FILE}`);
  shutdown();
  await waitForEnter();
  process.exit(1);
}

/** Kills server, tunnel and npm with everything they started. Synchronous: safe in exit handlers. */
function shutdown() {
  shuttingDown = true;
  for (const child of children) killTree(child.pid);
  children.clear();
  rmSync(PID_FILE, { force: true });
}

// A closed window (X) must not crash the handlers while the console goes away.
process.stdout.on("error", () => {});
process.stderr.on("error", () => {});

process.on("SIGINT", () => {
  log("Gasim server i tunel...");
  shutdown();
  process.exit(0);
});
// Window closed with X (Windows: SIGHUP, a few seconds before the process is killed), Ctrl+Break, Terminal closed.
for (const signal of ["SIGHUP", "SIGBREAK", "SIGTERM"]) {
  process.on(signal, () => {
    toFile(`${stamp()}  Prozor zatvoren (${signal}): gasim server i tunel.
`);
    shutdown();
    process.exit(0);
  });
}
process.on("exit", () => {
  if (children.size > 0) shutdown();
});
process.on("uncaughtException", (err) => void fail(`Neočekivana greška: ${err?.stack ?? err}`));

// ---------- helpers ----------

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Runs a command to the end; output to console + log (and into `collect`, if given).
 * Resolves with the exit code.
 */
function run(cmd, cmdArgs, { env, prefix = "", shell = false, collect } = {}) {
  return new Promise((resolve) => {
    const child = track(spawn(cmd, cmdArgs, { cwd: ROOT, env: { ...process.env, ...env }, shell }));
    const onLine = collect ? (line) => collect.push(line) : undefined;
    pipeLines(child.stdout, prefix, false, onLine);
    pipeLines(child.stderr, prefix, false, onLine);
    child.on("error", (err) => {
      warn(`${cmd}: ${err.message}`);
      resolve(1);
    });
    child.on("close", (code) => resolve(code ?? 1));
  });
}
const npm = (npmArgs, env, collect) => run("npm", npmArgs, { env, shell: IS_WIN, collect });

const mtime = (path) => {
  try {
    return statSync(path).mtimeMs;
  } catch {
    return 0;
  }
};
const SKIP_DIRS = new Set(["node_modules", "dist", ".vite"]);
/** Newest modification time of the files under `dir` (build output and caches excluded). */
function newestIn(dir) {
  let newest = 0;
  if (!existsSync(dir)) return newest;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) newest = Math.max(newest, newestIn(path));
    } else if (!entry.name.endsWith(".tsbuildinfo")) {
      newest = Math.max(newest, mtime(path));
    }
  }
  return newest;
}

function openBrowser(url) {
  const [cmd, cmdArgs] = IS_WIN
    ? ["rundll32", ["url.dll,FileProtocolHandler", url]]
    : process.platform === "darwin"
      ? ["open", [url]]
      : ["xdg-open", [url]];
  const child = spawn(cmd, cmdArgs, { stdio: "ignore", detached: true });
  child.on("error", () => warn(`Ne mogu da otvorim browser; otvori ručno: ${url}`));
  child.unref();
}

function writeAddress(base, mode) {
  const text = base
    ? `Režim:  ${mode}\nAdmin:  ${base}/admin\nIgra:   ${base}/\nVreme:  ${stamp()}\n`
    : `Režim:  ${mode}\nAdresa još nije poznata (${stamp()}), pogledaj prozor ili ${LOG_FILE}\n`;
  writeFileSync(ADDRESS_FILE, text);
}

async function isUp(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    return res.ok;
  } catch {
    return false;
  }
}

/** LAN IPv4 of this laptop: private ranges only, virtual adapters skipped. */
function lanAddress() {
  const virtual = /vethernet|wsl|virtualbox|vmware|docker|hyper-v|loopback|tailscale|zerotier|bluetooth|utun|bridge/i;
  const rank = (ip) => (ip.startsWith("192.168.") ? 0 : ip.startsWith("10.") ? 1 : /^172\.(1[6-9]|2\d|3[01])\./.test(ip) ? 2 : -1);
  const found = [];
  for (const [name, addrs] of Object.entries(networkInterfaces())) {
    if (virtual.test(name)) continue;
    for (const a of addrs ?? []) {
      const v4 = a.family === "IPv4" || a.family === 4;
      if (v4 && !a.internal && rank(a.address) >= 0) found.push({ name, ip: a.address, r: rank(a.address) });
    }
  }
  found.sort((a, b) => a.r - b.r);
  return found;
}

// ---------- steps ----------

function checkNode() {
  const [major, minor] = process.versions.node.split(".").map(Number);
  if (major < 22 || (major === 22 && minor < 13)) {
    return fail(`Potreban je Node.js 22.13 ili noviji (sada ${process.versions.node}). Instaliraj sa https://nodejs.org`);
  }
}

async function ensureDependencies() {
  const installed = join(ROOT, "node_modules", ".package-lock.json");
  if (existsSync(installed) && mtime(join(ROOT, "package-lock.json")) <= mtime(installed)) return;
  log(existsSync(installed) ? "package-lock.json je noviji od node_modules: npm ci..." : "Nema node_modules: npm ci...");
  const output = [];
  if ((await npm(["ci"], undefined, output)) !== 0) await fail(npmFailureReason(output));
}

async function ensureBuild() {
  const built = mtime(BUILD_MARKER);
  const sources = Math.max(
    newestIn(join(ROOT, "apps", "web")),
    newestIn(join(ROOT, "packages", "shared")),
    mtime(join(ROOT, "package-lock.json")),
    mtime(join(ROOT, "tsconfig.base.json")),
  );
  const reason = REBUILD
    ? "force build"
    : !existsSync(join(DIST, "index.html"))
      ? "nema build-a"
      : !built
        ? "build nije napravljen za štand"
        : sources > built
          ? "kod je noviji od build-a"
          : "";
  if (!reason) return log("Build je ažuran.");
  log(`Build (${reason})...`);
  // Stand build: test helpers always off and the QR always follows the address admin is opened from,
  // whatever a local .env says (variables already in the environment win over .env files in Vite).
  if ((await npm(["run", "build"], { VITE_TEST: "false", VITE_PUBLIC_URL: "" })) !== 0) await fail("Build nije uspeo.");
  writeFileSync(BUILD_MARKER, `${new Date().toISOString()}\n`);
  log("Build gotov.");
}

async function resetEvent() {
  log("Novi event (prazna lista)...");
  const code = await run(process.execPath, [...NODE_TS, "apps/server/src/reset-event.ts"]);
  if (code !== 0) await fail("reset-event nije uspeo.");
}

/** Starts the server, waits for /health; restarts it a few seconds after any crash (same database). */
async function startServer() {
  let firstStart = true;
  const health = `http://127.0.0.1:${PORT}/health`;

  const launch = () => {
    const child = track(
      spawn(process.execPath, [...NODE_TS, "apps/server/src/index.ts"], {
        cwd: ROOT,
        env: { ...process.env, PORT: String(PORT) },
      }),
    );
    pipeLines(child.stdout, "", false);
    pipeLines(child.stderr, "", false);
    child.on("close", (code) => {
      if (shuttingDown || firstStart) return;
      warn(`Server se ugasio (kod ${code}). Ponovo ga pokrećem za ${RESTART_DELAY_MS / 1000} s (baza ostaje ista).`);
      setTimeout(() => {
        if (!shuttingDown) {
          log("Ponovno pokretanje servera...");
          launch();
        }
      }, RESTART_DELAY_MS);
    });
    return child;
  };

  if (await isUp(health)) {
    const hint = IS_WIN ? " ili u Task Manager-u (Ctrl+Shift+Esc) završi procese „Node.js JavaScript Runtime” (node.exe)" : "";
    await fail(`Na portu ${PORT} već radi server. Zatvori stari prozor pokretača${hint}, pa pokreni ponovo.`);
  }
  const child = launch();
  let exited = false;
  child.on("close", () => (exited = true));
  for (let i = 0; i < 60 && !exited; i++) {
    if (await isUp(health)) {
      firstStart = false;
      return;
    }
    await sleep(500);
  }
  await fail(exited ? `Server nije mogao da se pokrene (port ${PORT} zauzet?).` : "Server ne odgovara na /health.");
}

function startLocal() {
  const found = lanAddress();
  let base = `http://localhost:${PORT}`;
  if (found.length === 0) {
    warn("Nisam našao adresu u lokalnoj mreži (Wi-Fi/hotspot?). QR će voditi na localhost: telefoni ne mogu da uđu.");
  } else {
    base = `http://${found[0].ip}:${PORT}`;
    if (found.length > 1) log(`Više mreža: ${found.map((f) => `${f.ip} (${f.name})`).join(", ")}; koristim ${found[0].ip}.`);
  }
  writeAddress(base, "lokalno (bez tunela)");
  log("");
  log(`Admin:  ${base}/admin`);
  log(`Igra:   ${base}/`);
  log("Telefoni moraju biti na istoj Wi-Fi mreži kao laptop. Ovaj prozor ne zatvaraj.");
  openBrowser(`${base}/admin`);
}

async function hasCloudflared() {
  return new Promise((resolve) => {
    const child = spawn("cloudflared", ["--version"], { stdio: "ignore" });
    child.on("error", () => resolve(false));
    child.on("close", (code) => resolve(code === 0));
  });
}

/**
 * Quick tunnel. Without internet cloudflared keeps trying by itself: we only wait.
 * It is started again only when the process really exits (a restart means a new address).
 */
async function startTunnel() {
  if (!(await hasCloudflared())) {
    const install = IS_WIN ? "winget install --id Cloudflare.cloudflared" : "brew install cloudflared";
    return fail(
      `cloudflared nije instaliran. Instaliraj ga jednom (treba internet):\n   ${install}\n` +
        `Bez interneta pokreni lokalni režim (fajl „Pokreni - lokalno (bez interneta).bat”).`,
    );
  }
  let address = "";

  const launch = () => {
    let waitTimer;
    const child = track(spawn("cloudflared", ["tunnel", "--url", `http://localhost:${PORT}`], { cwd: ROOT }));
    const onLine = (line) => {
      const match = line.match(/https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/);
      if (match && match[0] !== address) void announce(match[0], waitTimer);
    };
    // cloudflared is chatty: its output goes to the log only.
    pipeLines(child.stdout, "[tunnel]", true, onLine);
    pipeLines(child.stderr, "[tunnel]", true, onLine);
    let waited = 0;
    waitTimer = setInterval(() => {
      waited += 10;
      if (!address || waited % 30 === 0) log(`Čekam internet konekciju za tunel... (${waited} s)`);
    }, 10_000);
    child.on("close", (code) => {
      clearInterval(waitTimer);
      if (shuttingDown) return;
      warn(`cloudflared se ugasio (kod ${code}). Ponovo ga pokrećem za ${RESTART_DELAY_MS / 1000} s.`);
      if (address) warn("Tunel dobija NOVU adresu: stari QR više ne važi, admin se otvara ponovo sa novim QR-om.");
      address = "";
      writeAddress("", "tunel");
      setTimeout(() => !shuttingDown && launch(), RESTART_DELAY_MS);
    });
  };

  const announce = async (url, waitTimer) => {
    address = url;
    clearInterval(waitTimer);
    log(`Tunel adresa: ${url} (čekam da proradi...)`);
    for (let i = 0; !(await isUp(`${url}/health`)); i++) {
      if (address !== url || shuttingDown) return;
      if (i > 0 && i % 10 === 0) log("Adresa još ne odgovara, čekam...");
      await sleep(2000);
    }
    if (address !== url) return;
    writeAddress(url, "tunel");
    log("");
    log(`Admin:  ${url}/admin`);
    log(`Igra:   ${url}/`);
    log("Ovaj prozor ne zatvaraj do kraja događaja (nova adresa = stari QR ne radi).");
    openBrowser(`${url}/admin`);
  };

  writeAddress("", "tunel");
  log("Pokrećem tunel...");
  launch();
}

/**
 * Detached watchdog (no console, survives the window): when this launcher is gone it kills
 * whatever is still listed in the PID file. Covers closing the window with X even if the
 * exit handlers above do not get to run.
 */
function startWatchdog() {
  writePids();
  const watchdog = spawn(process.execPath, [join(ROOT, "scripts", "launcher-watchdog.mjs"), String(process.pid), PID_FILE], {
    cwd: ROOT,
    detached: true,
    stdio: "ignore",
    windowsHide: true,
  });
  watchdog.on("error", (err) => warn(`Watchdog nije pokrenut: ${err.message}`));
  watchdog.unref();
}

// ---------- main ----------

toFile(`\n===== ${stamp()}  start ${[...args].join(" ") || "(tunel)"} =====\n`);
log(`ESCAPE.EXE štand: ${LOCAL ? "lokalni režim" : "tunel"}${RESET ? ", novi event" : ""}${REBUILD ? ", force build" : ""}`);
await checkNode();
startWatchdog();
await ensureDependencies();
await ensureBuild();
if (RESET) await resetEvent();
await startServer();
log(`Server radi na portu ${PORT}.`);
if (LOCAL) startLocal();
else await startTunnel();
