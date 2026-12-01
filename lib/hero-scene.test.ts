import { describe, expect, it } from "vitest";
import { figureRect, hexToRgb, scenePalette, slideState } from "./hero-scene";
import { agentById } from "./landing-agents";

describe("hexToRgb", () => {
  it("converts a hex colour to 0–1 channels", () => {
    expect(hexToRgb("#ff0080")).toEqual([1, 0, 128 / 255]);
  });
});

describe("scenePalette", () => {
  it("lists dim, mid, accent and highlight as flat rgb triples", () => {
    const jett = agentById("jett");
    const pal = scenePalette(jett);
    expect(pal).toHaveLength(12);
    expect(pal.slice(0, 3)).toEqual(hexToRgb(jett.dim));
    expect(pal.slice(6, 9)).toEqual(hexToRgb(jett.color));
    expect(pal.slice(9, 12)).toEqual(hexToRgb(jett.hi));
    // mid sits halfway between dim and accent
    const dim = hexToRgb(jett.dim);
    const color = hexToRgb(jett.color);
    pal.slice(3, 6).forEach((c, i) => expect(c).toBeCloseTo((dim[i] + color[i]) / 2, 5));
  });
});

describe("figureRect", () => {
  const fit = { hx: 0.5, hy: 0.2, fy: 1, y: 0.25 };
  const anchor = { x: 100, y: 0, width: 400, height: 800 };

  it("scales so face-to-feet spans 1.25 anchor heights", () => {
    const r = figureRect(fit, 1000, 2000, anchor);
    expect(r.h * (fit.fy - fit.hy)).toBeCloseTo(800 * 1.25);
  });

  it("puts the face at the anchor's horizontal centre and `y` down its height", () => {
    const r = figureRect(fit, 1000, 2000, anchor);
    expect(r.x + r.w * fit.hx).toBeCloseTo(100 + 200);
    expect(r.y + r.h * fit.hy).toBeCloseTo(800 * 0.25);
  });
});

describe("slideState", () => {
  it("rests with the new agent fully in place", () => {
    expect(slideState(1, 1, 600, 3)).toMatchObject({ offIn: 0, fadeIn: 1, fadeOut: 0 });
  });

  it("starts the new agent off to the side, opposite to the direction of travel", () => {
    const s = slideState(0, 1, 600, 3);
    expect(s.offIn).toBe(-450);
    expect(s.fadeIn).toBe(0);
    expect(s.fadeOut).toBe(1);
    expect(slideState(0, -1, 600, 3).offIn).toBe(450);
  });

  it("covers most of the distance early, then glides", () => {
    expect(Math.abs(slideState(0.25, 1, 600, 3).offIn)).toBeLessThan(450 * 0.15);
  });

  it("snaps offsets to the dither grid so dots don't smear", () => {
    for (const p of [0.05, 0.1, 0.2, 0.33]) {
      const s = slideState(p, 1, 601, 3);
      expect(Math.abs(s.offIn % 3)).toBe(0);
      expect(Math.abs(s.offOut % 3)).toBe(0);
    }
  });
});
