import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
// @ts-expect-error plain .mjs without types
import { isAlive, killTree, npmFailureReason } from "../../../scripts/launcher-lib.mjs";

const WATCHDOG = fileURLToPath(new URL("../../../scripts/launcher-watchdog.mjs", import.meta.url));

describe("npm ci failure reason", () => {
  const EPERM = [
    "npm error code EPERM",
    "npm error syscall unlink",
    "npm error path C:\stand\node_modules\esbuild\esbuild.exe",
    "npm error Error: EPERM: operation not permitted, unlink 'C:\stand\node_modules\esbuild\esbuild.exe'",
  ];

  it("a locked file says so, shows npm's line and points to Task Manager – not to the internet", () => {
    const msg: string = npmFailureReason(EPERM, "win32");
    expect(msg).toContain("zaključan");
    expect(msg).toContain("EPERM");
    expect(msg).toContain("Task Manager");
    expect(msg).toContain("node.exe");
    expect(msg).not.toContain("internet");
  });

  it("EBUSY counts as locked too; macOS gets its own hint", () => {
    const msg: string = npmFailureReason(["npm error EBUSY: resource busy or locked, rename 'x'"], "darwin");
    expect(msg).toContain("zaključan");
    expect(msg).not.toContain("Task Manager");
  });

  it("network errors say internet", () => {
    const msg: string = npmFailureReason(["npm error code ENOTFOUND", "npm error network request failed"], "win32");
    expect(msg).toContain("internet");
    expect(msg).toContain("ENOTFOUND");
  });

  it("anything else shows npm's own error lines", () => {
    const msg: string = npmFailureReason(["added 3 packages", "npm error code ELSPROBLEMS", "npm error invalid: foo"], "win32");
    expect(msg).toContain("ELSPROBLEMS");
    expect(msg).toContain("invalid: foo");
    expect(msg).not.toContain("added 3 packages");
  });
});

describe("launcher watchdog", () => {
  const started: ChildProcess[] = [];
  const sleeper = (): ChildProcess => {
    const p = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { stdio: "ignore" });
    started.push(p);
    return p;
  };
  const waitFor = async (cond: () => boolean, ms: number): Promise<boolean> => {
    for (const end = Date.now() + ms; Date.now() < end; ) {
      if (cond()) return true;
      await new Promise((r) => setTimeout(r, 100));
    }
    return cond();
  };
  afterEach(() => {
    for (const p of started) if (p.pid && isAlive(p.pid)) killTree(p.pid);
    started.length = 0;
  });

  it("kills the listed processes once the launcher is gone (window closed with X)", async () => {
    const launcher = sleeper();
    const server = sleeper();
    const pidFile = join(mkdtempSync(join(tmpdir(), "jetescape-wd-")), "pids.json");
    writeFileSync(pidFile, JSON.stringify([server.pid]));
    const watchdog = spawn(process.execPath, [WATCHDOG, String(launcher.pid), pidFile], { stdio: "ignore" });
    started.push(watchdog);

    await new Promise((r) => setTimeout(r, 1500));
    expect(isAlive(server.pid!)).toBe(true); // launcher alive: nothing happens

    launcher.kill("SIGKILL"); // no handlers run, like a console killed by Windows
    expect(await waitFor(() => !isAlive(server.pid!), 8000)).toBe(true);
    expect(await waitFor(() => !isAlive(watchdog.pid!), 4000)).toBe(true);
  }, 20_000);
});
