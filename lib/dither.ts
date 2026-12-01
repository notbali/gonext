/**
 * The landing page's retro dither look: an 8x8 ordered (Bayer) dither drawn in
 * four tones of the active agent's colour. Pure maths only; the canvas drawing
 * lives in components/landing.
 */

/** 8x8 Bayer threshold matrix, row-major, values 0–63. */
export const BAYER8 = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30,
  54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23,
  61, 29, 53, 21,
] as const;

export function clamp01(v: number) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function smoothstep(a: number, b: number, x: number) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

/**
 * Which of `steps` tones (0 = empty) a cell with brightness `value` gets. The Bayer
 * threshold only chooses between the two tones either side of the value, so shading
 * stays readable, and it's keyed to the cell's screen position so a moving image
 * re-dithers against a fixed grid instead of smearing.
 */
export function ditherLevel(value: number, x: number, y: number, steps: number) {
  if (value <= 0) return 0;
  const threshold = (BAYER8[(y & 7) * 8 + (x & 7)] + 0.5) / 64;
  const q = Math.min(value, 1) * steps;
  let level = Math.floor(q);
  if (q - level > threshold) level++;
  return Math.min(level, steps);
}

/** Fast in, long glide out: most of the distance is covered in the first fifth. */
export function easeOutExpo(p: number) {
  if (p <= 0) return 0;
  if (p >= 1) return 1;
  return 1 - Math.pow(2, -12 * p);
}

export function easeInCubic(p: number) {
  return p * p * p;
}

function channels(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const;
}

export function rgba(hex: string, alpha: number) {
  const [r, g, b] = channels(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

export function mixHex(from: string, to: string, k: number) {
  const a = channels(from);
  const b = channels(to);
  const m = (i: number) => Math.round(a[i] + (b[i] - a[i]) * k);
  return `rgb(${m(0)},${m(1)},${m(2)})`;
}

/** Tone 0 is empty; then dim, mid, accent and highlight. */
export function paletteFor(agent: { dim: string; color: string; hi: string }): (string | null)[] {
  return [null, agent.dim, mixHex(agent.dim, agent.color, 0.5), agent.color, agent.hi];
}

/**
 * Brightness to dither for one pixel of agent art (channels 0–1). A floor keeps dark
 * clothing visible as dim dots, and saturation lifts glowing effects.
 */
export function pixelValue(r: number, g: number, b: number) {
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  const sat = Math.max(r, g, b) - Math.min(r, g, b);
  return clamp01(0.2 + 0.9 * lum + 0.3 * sat);
}

/** The flowing background bands at pixel (X, Y). `time` (seconds) makes them drift. */
export function waveValue(X: number, Y: number, seed: number, time: number) {
  const f = Math.sin(X * 0.01 + 2.4 * Math.sin(Y * 0.0055 + seed + time * 0.12) + seed * 3 - time * 0.35);
  const g = Math.sin(X * 0.004 - Y * 0.009 + seed * 1.3 + time * 0.08);
  return clamp01(0.62 * Math.pow(Math.max(0, f), 3) * (0.35 + 0.65 * Math.max(0, g + 0.4)));
}
