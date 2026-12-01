"use client";

import { useEffect, useRef } from "react";
import { clamp01, easeInCubic, easeOutExpo, paletteFor, pixelValue, smoothstep, waveValue } from "@/lib/dither";
import { agentById, LANDING_AGENTS, type LandingAgent } from "@/lib/landing-agents";
import { DotBatch, prefersReducedMotion, prepareSurface, type Surface } from "./canvas";

/** How long each agent rests before the next, and how long the entrance takes. */
export const HOLD_MS = 6500;
const SLIDE_MS = 1100;
/** Face-to-feet distance, in column heights, for every agent. */
const SPAN = 1.25;
/** Idle redraws (drifting waves, glint) are capped well below 60fps. */
const IDLE_FRAME_MS = 33;

type Figure = { v: Float32Array; a: Float32Array };
type Transition = { from: string; to: string; start: number; dir: 1 | -1 };

/**
 * The hero's dithered agent art. Draws the active agent over drifting dither waves;
 * when `agentId` changes the new agent slides in from the side (fast, then a long
 * deceleration) and materialises dot by dot while the old one dissolves away. Also
 * runs the rotation timer, calling `onAdvance` when it's time for the next agent.
 */
export function DitherShowcase({
  agentId,
  paused,
  onAdvance,
  progressRef,
}: {
  agentId: string;
  /** Stops the rotation timer (the visitor paused it or is hovering the hero). */
  paused: boolean;
  onAdvance: () => void;
  /** A bar whose scaleX this component drives from 0 to 1 over each hold. */
  progressRef: React.RefObject<HTMLElement | null>;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const state = useRef({
    shown: agentId,
    transition: null as Transition | null,
    elapsed: 0,
    inView: true,
    images: new Map<string, HTMLImageElement | null>(),
    figures: new Map<string, Figure>(),
    lastFrame: 0,
    lastDraw: 0,
    dirty: true,
  });
  const paused$ = useRef(paused);
  const onAdvance$ = useRef(onAdvance);
  useEffect(() => {
    paused$.current = paused;
    onAdvance$.current = onAdvance;
  });

  // A new agent: start the entrance from whatever was on screen.
  useEffect(() => {
    const s = state.current;
    if (agentId === s.shown) return;
    const from = s.transition?.to ?? s.shown;
    const order = LANDING_AGENTS.map((a) => a.id);
    const delta = (order.indexOf(agentId) - order.indexOf(from) + order.length) % order.length;
    s.transition = prefersReducedMotion()
      ? null
      : { from, to: agentId, start: performance.now(), dir: delta === order.length - 1 ? -1 : 1 };
    s.shown = agentId;
    s.elapsed = 0;
    s.dirty = true;
  }, [agentId]);

  useEffect(() => {
    const s = state.current;
    const canvas = canvasRef.current;

    // Load every render up front so a slide never waits on the network.
    for (const agent of LANDING_AGENTS) {
      if (s.images.has(agent.id) || typeof Image === "undefined") continue;
      const img = new Image();
      s.images.set(agent.id, null);
      img.onload = () => {
        s.images.set(agent.id, img);
        s.figures.clear();
        s.dirty = true;
      };
      img.src = agent.art;
    }

    const resize = typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(() => { s.figures.clear(); s.dirty = true; })
      : null;
    const seen = typeof IntersectionObserver !== "undefined"
      ? new IntersectionObserver((entries) => { s.inView = entries[0]?.isIntersecting ?? true; })
      : null;
    if (canvas) {
      resize?.observe(canvas);
      seen?.observe(canvas);
    }

    if (typeof requestAnimationFrame === "undefined") return;
    let raf = 0;
    const frame = (now: number) => {
      const dt = s.lastFrame ? Math.min(now - s.lastFrame, 100) : 0;
      s.lastFrame = now;
      const reduced = prefersReducedMotion();
      const visible = s.inView && !document.hidden;

      if (visible && !reduced && !paused$.current && !s.transition) {
        s.elapsed += dt;
        if (s.elapsed >= HOLD_MS) {
          s.elapsed = 0;
          onAdvance$.current();
        }
      }
      const bar = progressRef.current;
      if (bar) bar.style.transform = `scaleX(${Math.min(1, s.elapsed / HOLD_MS).toFixed(4)})`;

      const animating = !!s.transition || (!reduced && now - s.lastDraw >= IDLE_FRAME_MS);
      if (visible && (s.dirty || animating)) {
        draw(canvas, s, now, reduced);
        s.lastDraw = now;
        s.dirty = false;
        if (s.transition && now - s.transition.start >= SLIDE_MS) {
          s.transition = null;
          s.dirty = true;
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      resize?.disconnect();
      seen?.disconnect();
    };
  }, [progressRef]);

  return <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 block h-full w-full" />;
}

function figureFor(s: { images: Map<string, HTMLImageElement | null>; figures: Map<string, Figure> }, agent: LandingAgent, surface: Surface) {
  const key = `${agent.id}:${surface.cols}x${surface.rows}`;
  const cached = s.figures.get(key);
  if (cached) return cached;
  const img = s.images.get(agent.id);
  if (!img) return null;

  const { cols, rows } = surface;
  const off = document.createElement("canvas");
  off.width = cols;
  off.height = rows;
  const oc = off.getContext("2d");
  if (!oc) return null;
  const { hx, hy, fy, y } = agent.fit;
  const scale = (rows * SPAN) / (img.height * (fy - hy));
  const dw = img.width * scale;
  const dh = img.height * scale;
  oc.drawImage(img, cols * 0.5 - dw * hx, rows * y - dh * hy, dw, dh);

  const data = oc.getImageData(0, 0, cols, rows).data;
  const v = new Float32Array(cols * rows);
  const a = new Float32Array(cols * rows);
  for (let k = 0; k < cols * rows; k++) {
    const alpha = data[k * 4 + 3] / 255;
    if (alpha < 0.05) continue;
    v[k] = pixelValue(data[k * 4] / 255, data[k * 4 + 1] / 255, data[k * 4 + 2] / 255);
    a[k] = alpha;
  }
  const figure = { v, a };
  s.figures.set(key, figure);
  return figure;
}

function draw(
  canvas: HTMLCanvasElement | null,
  s: { shown: string; transition: Transition | null; images: Map<string, HTMLImageElement | null>; figures: Map<string, Figure> },
  now: number,
  reduced: boolean,
) {
  const surface = prepareSurface(canvas);
  if (!surface) return;
  const { W, H, cols, rows, cell } = surface;
  const t = s.transition;
  const to = agentById(t ? t.to : s.shown);
  const from = t ? agentById(t.from) : null;
  const time = reduced ? 0 : now / 1000;

  const figTo = figureFor(s, to, surface);
  const figFrom = from ? figureFor(s, from, surface) : null;

  let offIn = 0, offOut = 0, fadeOut = 0, fadeIn = 1;
  if (t) {
    const p = clamp01((now - t.start) / SLIDE_MS);
    offIn = Math.round((1 - easeOutExpo(p)) * cols * 0.75) * -t.dir;
    const q = clamp01(p / 0.45);
    offOut = Math.round(easeInCubic(q) * cols * 0.4) * t.dir;
    fadeOut = 1 - q;
    fadeIn = clamp01(p / 0.35); // materialises dot by dot as it arrives
  }
  // A soft band of light that sweeps down the figure every few seconds.
  const glintY = reduced ? -1 : ((time % 6) / 6) * 1.4 - 0.2;

  const palTo = paletteFor(to);
  const palFrom = from ? paletteFor(from) : palTo;
  const batch = new DotBatch(surface);

  for (let y = 0; y < rows; y++) {
    const row = y * cols;
    const Y = y * cell;
    const glint = glintY < 0 ? 0 : 0.22 * Math.exp(-((Y / H - glintY) ** 2) / 0.0015);
    const vFade = 0.3 + 0.7 * smoothstep(0, H, Y);
    for (let x = 0; x < cols; x++) {
      const X = x * cell;
      let v = waveValue(X, Y, to.seed, time) * 0.8 * vFade * smoothstep(0, W * 0.25, X);
      let palette = palTo;

      if (figFrom && fadeOut > 0) {
        const sx = x - offOut;
        if (sx >= 0 && sx < cols) {
          const ao = figFrom.a[row + sx];
          if (ao > 0.05) {
            v = Math.max(v * (1 - ao), figFrom.v[row + sx] * ao * fadeOut);
            palette = palFrom;
          }
        }
      }
      if (figTo) {
        const sx = x - offIn;
        if (sx >= 0 && sx < cols) {
          const ai = figTo.a[row + sx] * fadeIn;
          if (ai > 0.05) {
            v = (figTo.v[row + sx] + glint) * ai + v * (1 - ai) * 0.3;
            palette = palTo;
          }
        }
      }
      if (v > 0.02) batch.add(x, y, v, palette);
    }
  }
  batch.flush();
}
