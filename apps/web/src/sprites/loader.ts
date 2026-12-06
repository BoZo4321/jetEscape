import type { AsciiGrid } from "./ascii";
import type { PixelImage } from "./pixels";

export type SpriteKey =
  | "s2_0"
  | "s2_1"
  | "s2_2"
  | "s2_3"
  | "s2_4"
  | "sad"
  | "shocked"
  | "dancing"
  | "greeting"
  | "logo";

export type KodeePose = "sad" | "shocked" | "dancing" | "greeting";

const FILES: Record<SpriteKey, string> = {
  s2_0: "samurai_idle_0.png",
  s2_1: "samurai_idle_1.png",
  s2_2: "samurai_idle_2.png",
  s2_3: "samurai_idle_3.png",
  s2_4: "samurai_idle_4.png",
  sad: "kodee_sad.png",
  shocked: "kodee_shocked.png",
  dancing: "kodee_dancing.png",
  greeting: "kodee_greeting.png",
  logo: "jetbrains_logo.png",
};

export interface SpriteEntry {
  img: HTMLImageElement;
  cache: Map<string, PixelImage>;
  grid: Map<string, AsciiGrid>;
  nat: PixelImage | null;
}

export const SPR: Partial<Record<SpriteKey, SpriteEntry>> = {};

let loading = false;

export function loadSprites(base = "assets/"): void {
  if (loading) return;
  loading = true;
  for (const k of Object.keys(FILES) as SpriteKey[]) {
    const im = new Image();
    im.onload = () => {
      SPR[k] = { img: im, cache: new Map(), grid: new Map(), nat: null };
    };
    im.src = base + FILES[k];
  }
}
