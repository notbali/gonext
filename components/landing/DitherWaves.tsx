"use client";

import { useEffect, useRef } from "react";
import { scenePalette } from "@/lib/hero-scene";
import { agentById } from "@/lib/landing-agents";
import { createDitherScene } from "./dither-gl";
import { prefersReducedMotion } from "./DitherHero";

const FRAME_MS = 40;

/** A full-bleed field of slowly drifting dither waves in the active agent's colours, drawn on the GPU. */
export function DitherWaves({ agentId }: { agentId: string }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const agent$ = useRef(agentId);
  const dirty = useRef(true);
  useEffect(() => {
    agent$.current = agentId;
    dirty.current = true;
  }, [agentId]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || typeof requestAnimationFrame === "undefined") return;
    const scene = createDitherScene(host);
    if (!scene) return;
    scene.resize();

    let inView = true;
    const seen = typeof IntersectionObserver !== "undefined"
      ? new IntersectionObserver((entries) => { inView = entries[0]?.isIntersecting ?? true; })
      : null;
    const resize = typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(() => { scene.resize(); dirty.current = true; })
      : null;
    seen?.observe(host);
    resize?.observe(host);

    let raf = 0;
    let last = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const reduced = prefersReducedMotion();
      const due = !reduced && now - last >= FRAME_MS;
      if (!inView || document.hidden || !(dirty.current || due)) return;
      const agent = agentById(agent$.current);
      scene.render({ time: reduced ? 0 : now / 1000, seed: agent.seed, waveGain: 0.75, palette: scenePalette(agent) });
      last = now;
      dirty.current = false;
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      seen?.disconnect();
      resize?.disconnect();
      scene.destroy();
    };
  }, []);

  return <div ref={hostRef} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden" />;
}
