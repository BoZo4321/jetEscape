import { describe, expect, it } from "vitest";
import { POSTER_LINES, WELCOME_LINES, wordCount } from "../../../apps/web/src/game/office-texts";

const poster = POSTER_LINES.join(" ");
const welcome = WELCOME_LINES.join(" ");

describe("office poster", () => {
  it("is at most 50 words", () => {
    expect(wordCount(POSTER_LINES)).toBeLessThanOrEqual(50);
  });

  it("names the IDEs, Kotlin and free use for students", () => {
    for (const ide of ["IntelliJ IDEA", "PyCharm", "WebStorm", "Rider", "GoLand", "CLion"]) expect(poster).toContain(ide);
    expect(poster).toContain("Kotlin");
    expect(poster).toMatch(/students.*free/i);
  });

  it("has no superlatives, numbers or dates", () => {
    expect(poster).not.toMatch(/\d/);
    expect(poster).not.toMatch(/\b(best|leading|most|world'?s|million|greatest|top|number one|#1)\b/i);
  });
});

describe("welcome computer", () => {
  it("explains only the game", () => {
    expect(welcome).toMatch(/Kodee.*trapped.*cave/i);
    expect(welcome).toMatch(/tap the screen to walk/i);
    expect(welcome).toMatch(/tap a computer/i);
    expect(welcome).toMatch(/3 computers/);
    expect(welcome).toMatch(/solved or skipped/);
    expect(welcome).toMatch(/only while a challenge is open/);
    expect(welcome).toMatch(/revealed only at the end/);
    for (const ide of ["IntelliJ", "PyCharm", "WebStorm", "IDE"]) expect(welcome).not.toContain(ide);
  });
});
