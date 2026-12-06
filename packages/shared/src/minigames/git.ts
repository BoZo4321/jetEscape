/**
 * Git Rescue: a pure simulated repository (no real Git). The phone runs it live; the evaluator
 * replays the player's command indices with gitPlay() to score branch / stage / commit.
 */
export const GIT_CMDS: readonly (readonly [string, string])[] = [
  ["git status", "show what has changed"],
  ["git switch -c repair", 'create branch "repair" and move to it'],
  ["git add door.js", "stage door.js for the next commit"],
  ['git commit -m "Fix door"', "save the staged changes as a commit"],
  ["git switch main", "go back to branch main"],
  ["git add README.md", "stage README.md"],
];

export const GIT_OBJECTIVES = ["1. Create the repair branch", "2. Stage door.js", "3. Commit the fix on the repair branch"] as const;

export interface GitState {
  br: string;
  brs: string[];
  mod: string[];
  stg: string[];
  ob: [boolean, boolean, boolean];
  fail: boolean;
  log: string[];
}

export function gitInit(): GitState {
  return {
    br: "main",
    brs: ["main"],
    mod: ["door.js"],
    stg: [],
    ob: [false, false, false],
    fail: false,
    log: ["Repository ready. You fixed door.js but have not saved it in Git yet."],
  };
}

/** True once the stage should end by itself: the fix was committed somewhere. */
export function gitFinished(g: GitState): boolean {
  return g.ob[2] || g.fail;
}

export function gitRun(g: GitState, i: number, hash: () => string = () => Math.random().toString(16).slice(2, 9)): void {
  const cmd = GIT_CMDS[i];
  if (!cmd) return;
  const out: string[] = [];
  g.log.push("$ " + cmd[0]);
  if (i === 0) {
    out.push(`On branch ${g.br}`);
    if (g.stg.length) out.push("Staged, ready to commit: " + g.stg.join(", "));
    if (g.mod.length) out.push("Changed but not staged: " + g.mod.join(", "));
    if (!g.stg.length && !g.mod.length) out.push("nothing to commit, working tree clean");
  } else if (i === 1) {
    if (g.brs.includes("repair")) out.push("fatal: a branch named 'repair' already exists");
    else {
      g.brs.push("repair");
      g.br = "repair";
      g.ob[0] = true;
      out.push("Switched to a new branch 'repair' (your changes came along)");
    }
  } else if (i === 2) {
    if (g.mod.includes("door.js")) {
      g.mod = g.mod.filter((f) => f !== "door.js");
      g.stg.push("door.js");
      g.ob[1] = true;
      out.push("door.js staged");
    } else out.push(g.stg.includes("door.js") ? "door.js is already staged" : "nothing to add: door.js is already committed");
  } else if (i === 3) {
    if (!g.stg.length) out.push(g.mod.length ? "nothing staged: run git add first" : "nothing to commit, working tree clean");
    else {
      out.push(`[${g.br} ${hash()}] Fix door, 1 file changed`);
      if (g.br === "repair") g.ob[2] = true;
      else {
        g.fail = true;
        out.push("warning: the fix was committed on main, not on the repair branch");
      }
      g.stg = [];
    }
  } else if (i === 4) {
    if (g.br === "main") out.push("Already on 'main'");
    else {
      g.br = "main";
      out.push("Switched to branch 'main'");
    }
  } else if (i === 5) out.push("fatal: README.md does not exist, nothing to stage");
  g.log.push(...out);
}

/**
 * Runs command indices (into GIT_CMDS) from a fresh repository; commands after the stage
 * has ended (fix committed) are ignored, as on the phone.
 */
export function gitPlay(seq: readonly number[]): GitState {
  const g = gitInit();
  for (const n of seq) {
    if (gitFinished(g)) break;
    gitRun(g, n, () => "abc1234");
  }
  return g;
}
