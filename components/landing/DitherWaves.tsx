"use client";

import { useEffect, useRef } from "react";
import { paletteFor, smoothstep, waveValue } from "@/lib/dither";
import { agentById } from "@/lib/landing-agents";
import { DotBatch, prefersReducedMotion, prepareSurface } from "./canvas";

const FRAME_MS = 40;

/** A full-bleed field of slowly drifting dither waves in the active agent's colours. */
export function DitherWaves({ agentId }: { agentId: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const agent$ = useRef(agentId);
  const dirty = useRef(true);
  useEffect(() => {
    agent$.current = agentId;
    dirty.current = true;
  }, [agentId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    let inView = true;
    const seen = typeof IntersectionObserver !== "undefined"
      ? new IntersectionObserver((entries) => { inView = entries[0]?.isIntersecting ?? true; })
      : null;
    const resize = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => { dirty.current = true; }) : null;
    if (canvas) {
      seen?.observe(canvas);
      resize?.observe(canvas);
    }
    if (typeof requestAnimationFrame === "undefined") return;

    let raf = 0;
    let last = 0;
    const frame = (now: number) => {
      const reduced = prefersReducedMotion();
      const due = !reduced && now - last >= FRAME_MS;
      if (inView && !document.hidden && (dirty.current || due)) {
        const surface = prepareSurface(canvas);
        if (surface) {
          const agent = agentById(agent$.current);
          const palette = paletteFor(agent);
          const time = reduced ? 0 : now / 1000;
          const batch = new DotBatch(surface);
          for (let y = 0; y < surface.rows; y++) {
            const Y = y * surface.cell;
            const fade = 0.75 * (0.3 + 0.7 * smoothstep(0, surface.H, Y));
            for (let x = 0; x < surface.cols; x++) {
              const v = waveValue(x * surface.cell, Y, agent.seed, time) * fade;
              if (v > 0.02) batch.add(x, y, v, palette);
            }
          }
          batch.flush();
        }
        last = now;
        dirty.current = false;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      seen?.disconnect();
      resize?.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 block h-full w-full" />;
}
