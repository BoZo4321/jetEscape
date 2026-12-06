/** Texts of the intro room (office): the poster is about JetBrains, the welcome computer only about the game. */

/** Poster popup: short, factual, at most 50 words. */
export const POSTER_TITLE = "About JetBrains";
export const POSTER_LINES = [
  "JetBrains makes IDEs: IntelliJ IDEA, PyCharm, WebStorm, Rider, GoLand and CLion.",
  "The Kotlin language was created at JetBrains.",
  "Students can use JetBrains IDEs for free.",
] as const;

/** Welcome computer: how the game works. Its button is the only way to open the office door. */
export const WELCOME_TITLE = "Welcome to the JetBrains office";
export const WELCOME_LINES = [
  "Kodee, the Kotlin mascot, is trapped in the cave. Rescue it!",
  "Tap the screen to walk and tap a computer to open its challenge.",
  "Each room has 3 computers. The exit opens when all of them are solved or skipped.",
  "Time counts only while a challenge is open.",
  "Your score is revealed only at the end, and it decides what happens to Kodee.",
] as const;

export const wordCount = (lines: readonly string[]): number => lines.join(" ").split(/\s+/).filter(Boolean).length;
