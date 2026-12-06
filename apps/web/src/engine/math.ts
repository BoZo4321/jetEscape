const CC = new Map<number, string>();

export const col = (r: number, g: number, b: number): string => {
  r = r < 0 ? 0 : r > 255 ? 255 : r | 0;
  g = g < 0 ? 0 : g > 255 ? 255 : g | 0;
  b = b < 0 ? 0 : b > 255 ? 255 : b | 0;
  const k = ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2);
  let s = CC.get(k);
  if (!s) {
    s = `rgb(${r & 252},${g & 252},${b & 252})`;
    CC.set(k, s);
  }
  return s;
};

export const fr = (x: number): number => x - Math.floor(x);
export const mix = (x: number, y: number, k: number): number => x + (y - x) * k;
export const cl = (x: number, l = 0, h = 1): number => (x < l ? l : x > h ? h : x);

export const ss = (e0: number, e1: number, x: number): number => {
  const k = cl((x - e0) / (e1 - e0));
  return k * k * (3 - 2 * k);
};

export const hash = (n: number): number => fr(Math.sin(n * 127.1 + 311.7) * 43758.5453);

export const DENSE = " .:-=+*oO08%#@";
export const dense = (L: number): string => DENSE[Math.round(cl(L) * (DENSE.length - 1))]!;

export const nz = (x: number, y: number): number => {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const f = x - i;
  const g = y - j;
  const h = (a: number, b: number): number => hash(a * 57 + b * 131);
  const u = f * f * (3 - 2 * f);
  const v = g * g * (3 - 2 * g);
  return mix(mix(h(i, j), h(i + 1, j), u), mix(h(i, j + 1), h(i + 1, j + 1), u), v);
};
