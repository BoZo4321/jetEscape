import { describe, expect, it } from "vitest";
import { gitInit, gitPlay, gitRun } from "../../../apps/web/src/game/minigames/gitsim";

const score = (seq: number[]) => gitPlay(seq).ob.filter(Boolean).length;

describe("Git Rescue simulator", () => {
  it("[switch, add, commit] completes 3/3", () => {
    const g = gitPlay([1, 2, 3]);
    expect(g.ob).toEqual([true, true, true]);
    expect(g.fail).toBe(false);
    expect(g.log).toContain("[repair abc1234] Fix door, 1 file changed");
  });

  it("[commit, switch, add] gives 2/3: the commit had nothing staged", () => {
    const g = gitPlay([3, 1, 2]);
    expect(score([3, 1, 2])).toBe(2);
    expect(g.ob).toEqual([true, true, false]);
    expect(g.log).toContain("nothing staged: run git add first");
  });

  it("[add, commit] commits on main and fails objective 3", () => {
    const g = gitPlay([2, 3]);
    expect(g.fail).toBe(true);
    expect(g.ob).toEqual([false, true, false]);
    expect(g.log).toContain("warning: the fix was committed on main, not on the repair branch");
  });

  it("the stage stops after the first commit", () => {
    const g = gitPlay([2, 3, 1]);
    expect(g.ob[0]).toBe(false);
  });

  it("prints the prototype's messages for wrong commands", () => {
    const g = gitInit();
    gitRun(g, 0);
    gitRun(g, 4);
    gitRun(g, 5);
    gitRun(g, 1);
    gitRun(g, 1);
    expect(g.log).toEqual([
      "Repository ready. You fixed door.js but have not saved it in Git yet.",
      "$ git status",
      "On branch main",
      "Changed but not staged: door.js",
      "$ git switch main",
      "Already on 'main'",
      "$ git add README.md",
      "fatal: README.md does not exist, nothing to stage",
      "$ git switch -c repair",
      "Switched to a new branch 'repair' (your changes came along)",
      "$ git switch -c repair",
      "fatal: a branch named 'repair' already exists",
    ]);
  });
});
