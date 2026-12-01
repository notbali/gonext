/**
 * Layout and timing maths for the landing hero's WebGL dither scene. The drawing
 * itself happens in a fragment shader (components/landing/dither-gl.ts); this file
 * only decides where things go, so it can be tested without a GPU.
 */
import { clamp01, easeInCubic, easeOutExpo } from "./dither";
import type { LandingAgent } from "./landing-agents";

/** Face-to-feet distance, in anchor heights, for every agent. */
export const FIGURE_SPAN = 1.25;

export type Rect = { x: number; y: number; w: number; h: number };
export type Anchor = { x: number; y: number; width: number; height: number };

export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1, 7), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** The four dither tones (dim, mid, accent, highlight) as 12 floats for a vec3[4] uniform. */
export function scenePalette(agent: Pick<LandingAgent, "dim" | "color" | "hi">): number[] {
  const dim = hexToRgb(agent.dim);
  const color = hexToRgb(agent.color);
  const mid = dim.map((c, i) => (c + color[i]) / 2);
  return [...dim, ...mid, ...color, ...hexToRgb(agent.hi)];
}

/**
 * Where an agent's render sits, in CSS px relative to the scene: scaled so face-to-feet
 * is FIGURE_SPAN anchor heights, face centred horizontally in the anchor and `fit.y`
 * of the way down it. Every agent lines up the same way.
 */
export function figureRect(fit: LandingAgent["fit"], imgW: number, imgH: number, anchor: Anchor): Rect {
  const scale = (anchor.height * FIGURE_SPAN) / (imgH * (fit.fy - fit.hy));
  const w = imgW * scale;
  const h = imgH * scale;
  return {
    x: anchor.x + anchor.width * 0.5 - w * fit.hx,
    y: anchor.y + anchor.height * fit.y - h * fit.hy,
    w,
    h,
  };
}

/**
 * Offsets (CSS px, snapped to the dither grid) and fades for an agent change at
 * progress `p` (0–1). The newcomer slides in fast then glides, materialising as it
 * comes; the outgoing agent drifts away and dissolves in the first half.
 */
export function slideState(p: number, dir: 1 | -1, width: number, cell: number) {
  const snap = (v: number) => Math.round(v / cell) * cell || 0;
  const q = clamp01(p / 0.45);
  return {
    offIn: snap((1 - easeOutExpo(p)) * width * 0.75) * -dir || 0,
    offOut: snap(easeInCubic(q) * width * 0.4) * dir || 0,
    fadeIn: clamp01(p / 0.35),
    fadeOut: 1 - q,
  };
}
