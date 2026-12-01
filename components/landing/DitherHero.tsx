"use client";

import { useEffect, useRef } from "react";
import { figureRect, scenePalette, slideState, type Anchor } from "@/lib/hero-scene";
import { agentById, LANDING_AGENTS } from "@/lib/landing-agents";
import { createDitherScene, DITHER_CELL, type DitherScene } from "./dither-gl";

/** How long each agent rests before the next, and how long the entrance takes. */
export const HOLD_MS = 6500;
const SLIDE_MS = 1100;
/** Waves are slow, so idle frames are capped at ~30fps; slides and the cursor reveal run every frame. */
const IDLE_FRAME_MS = 33;
const REVEAL_RADIUS = 150;

type Transition = { from: string; to: string; start: number; dir: 1 | -1 };

export function prefersReducedMotion() {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/**
 * The hero's full-bleed dither scene, drawn on the GPU. Waves cover the whole hero;
 * the active agent stands centred in `anchorRef` (the showcase column). On an agent
 * change the newcomer slides in and materialises while the old one dissolves, and
 * the pointer opens a full-colour window onto the art. Also runs the rotation timer,
 * calling `onAdvance` when it's time for the next agent.
 */
export function DitherHero({
  agentId,
  paused,
  onAdvance,
  progressRef,
  anchorRef,
}: {
  agentId: string;
  /** Stops the rotation timer (the visitor paused it or is hovering the hero). */
  paused: boolean;
  onAdvance: () => void;
  /** A bar whose scaleX this component drives from 0 to 1 over each hold. */
  progressRef: React.RefObject<HTMLElement | null>;
  /** The element the agent figure is centred in. */
  anchorRef: React.RefObject<HTMLElement | null>;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const state = useRef({ shown: agentId, transition: null as Transition | null, elapsed: 0, dirty: true });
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
    const host = hostRef.current;
    if (!host || typeof requestAnimationFrame === "undefined") return;
    const s = state.current;
    const scene: DitherScene | null = createDitherScene(host);

    let anchor: Anchor = { x: 0, y: 0, width: 1, height: 1 };
    const measure = () => {
      scene?.resize();
      const a = anchorRef.current;
      if (!a) return;
      const h = host.getBoundingClientRect();
      const r = a.getBoundingClientRect();
      anchor = { x: r.left - h.left, y: r.top - h.top, width: r.width, height: r.height };
      s.dirty = true;
    };
    measure();

    if (scene) {
      for (const agent of LANDING_AGENTS) {
        const img = new Image();
        img.decoding = "async";
        img.onload = () => {
          scene.addImage(agent.id, img);
          s.dirty = true;
        };
        img.src = agent.art;
      }
    }

    const resize = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    resize?.observe(host);
    if (anchorRef.current) resize?.observe(anchorRef.current);
    let inView = true;
    const seen = typeof IntersectionObserver !== "undefined"
      ? new IntersectionObserver((entries) => { inView = entries[0]?.isIntersecting ?? true; })
      : null;
    seen?.observe(host);

    // The pointer's full-colour window eases in and out and trails the cursor slightly.
    const pointer = { x: 0, y: 0, tx: 0, ty: 0, inside: false, presence: 0 };
    const zone = host.parentElement ?? host;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const r = host.getBoundingClientRect();
      pointer.tx = e.clientX - r.left;
      pointer.ty = e.clientY - r.top;
      if (!pointer.inside) {
        pointer.x = pointer.tx;
        pointer.y = pointer.ty;
      }
      pointer.inside = true;
    };
    const onLeave = () => { pointer.inside = false; };
    zone.addEventListener("pointermove", onMove, { passive: true });
    zone.addEventListener("pointerleave", onLeave, { passive: true });

    let raf = 0;
    let lastFrame = 0;
    let lastDraw = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = lastFrame ? Math.min(now - lastFrame, 100) : 0;
      lastFrame = now;
      const reduced = prefersReducedMotion();
      const visible = inView && !document.hidden;

      if (visible && !reduced && !paused$.current && !s.transition) {
        s.elapsed += dt;
        if (s.elapsed >= HOLD_MS) {
          s.elapsed = 0;
          onAdvance$.current();
        }
      }
      const bar = progressRef.current;
      if (bar) bar.style.transform = `scaleX(${Math.min(1, s.elapsed / HOLD_MS).toFixed(4)})`;

      if (!scene || !visible) return;
      const k = 1 - Math.exp(-dt / 160);
      pointer.presence += ((pointer.inside ? 1 : 0) - pointer.presence) * k;
      pointer.x += (pointer.tx - pointer.x) * (1 - Math.exp(-dt / 35));
      pointer.y += (pointer.ty - pointer.y) * (1 - Math.exp(-dt / 35));
      const revealing = pointer.presence > 0.002;

      const busy = !!s.transition || revealing;
      if (!s.dirty && !busy && (reduced || now - lastDraw < IDLE_FRAME_MS)) return;

      const t = s.transition;
      const to = agentById(t ? t.to : s.shown);
      const from = t ? agentById(t.from) : null;
      const slide = t ? slideState((now - t.start) / SLIDE_MS, t.dir, anchor.width, DITHER_CELL) : null;
      const rectFor = (id: string, fit: typeof to.fit, off: number) => {
        const size = scene.imageSize(id);
        if (!size) return { x: 0, y: 0, w: 1, h: 1 };
        const r = figureRect(fit, size[0], size[1], anchor);
        return { ...r, x: r.x + off };
      };
      const time = reduced ? 0 : now / 1000;
      // A soft band of light sweeps down the figure every few seconds.
      const glintY = reduced ? -1e5 : anchor.y + (((time % 6) / 6) * 1.4 - 0.2) * anchor.height;

      scene.render({
        time,
        seed: to.seed,
        waveGain: 0.8,
        palette: scenePalette(to),
        to: { id: to.id, rect: rectFor(to.id, to.fit, slide?.offIn ?? 0), fade: slide?.fadeIn ?? 1, palette: scenePalette(to) },
        from: from && slide
          ? { id: from.id, rect: rectFor(from.id, from.fit, slide.offOut), fade: slide.fadeOut, palette: scenePalette(from) }
          : null,
        glintY,
        glintH: anchor.height,
        pointer: [pointer.x, pointer.y],
        reveal: pointer.presence,
        radius: REVEAL_RADIUS,
        // Stacked (phone) layout: keep the figure out of the text below its column.
        clipY: anchor.y + anchor.height < scene.height - 8 ? anchor.y + anchor.height : undefined,
      });
      lastDraw = now;
      s.dirty = false;
      if (t && now - t.start >= SLIDE_MS) {
        s.transition = null;
        s.dirty = true;
      }
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      resize?.disconnect();
      seen?.disconnect();
      zone.removeEventListener("pointermove", onMove);
      zone.removeEventListener("pointerleave", onLeave);
      scene?.destroy();
    };
  }, [progressRef, anchorRef]);

  return <div ref={hostRef} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden" />;
}
