import { ditherLevel } from "@/lib/dither";

export const DITHER_CELL = 3; // px per dither dot, including its 1px gap

export type Surface = {
  ctx: CanvasRenderingContext2D;
  W: number;
  H: number;
  cols: number;
  rows: number;
  cell: number;
};

/** Sizes the canvas to its box at device resolution and clears it; null where canvas is unavailable. */
export function prepareSurface(canvas: HTMLCanvasElement | null): Surface | null {
  if (!canvas) return null;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const rect = canvas.getBoundingClientRect();
  const W = Math.max(1, Math.round(rect.width));
  const H = Math.max(1, Math.round(rect.height));
  const dpr = window.devicePixelRatio || 1;
  const pw = Math.round(W * dpr);
  const ph = Math.round(H * dpr);
  if (canvas.width !== pw || canvas.height !== ph) {
    canvas.width = pw;
    canvas.height = ph;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const cell = DITHER_CELL;
  return { ctx, W, H, cell, cols: Math.ceil(W / cell), rows: Math.ceil(H / cell) };
}

/**
 * Collects dots into one Path2D per (palette, tone) and fills each once, which is far
 * cheaper than a fillRect per dot at 60fps.
 */
export class DotBatch {
  private paths = new Map<string, Path2D>();
  constructor(private readonly surface: Surface) {}

  add(x: number, y: number, value: number, palette: (string | null)[]) {
    const level = ditherLevel(value, x, y, palette.length - 1);
    const color = palette[level];
    if (!color) return;
    let path = this.paths.get(color);
    if (!path) this.paths.set(color, (path = new Path2D()));
    const { cell } = this.surface;
    path.rect(x * cell, y * cell, cell - 1, cell - 1);
  }

  flush() {
    for (const [color, path] of this.paths) {
      this.surface.ctx.fillStyle = color;
      this.surface.ctx.fill(path);
    }
    this.paths.clear();
  }
}

export function prefersReducedMotion() {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}
