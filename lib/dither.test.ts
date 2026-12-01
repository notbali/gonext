import { describe, expect, it } from "vitest";
import {
  BAYER8,
  ditherLevel,
  easeInCubic,
  easeOutExpo,
  mixHex,
  paletteFor,
  pixelValue,
  rgba,
  waveValue,
} from "./dither";

describe("BAYER8", () => {
  it("holds every threshold 0–63 exactly once", () => {
    expect([...BAYER8].sort((a, b) => a - b)).toEqual(Array.from({ length: 64 }, (_, i) => i));
  });
});

describe("ditherLevel", () => {
  it("never draws empty cells and always draws full ones", () => {
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        expect(ditherLevel(0, x, y, 4)).toBe(0);
        expect(ditherLevel(1, x, y, 4)).toBe(4);
      }
    }
  });

  it("only ever picks one of the two tones either side of the value", () => {
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        expect([2, 3]).toContain(ditherLevel(0.6, x, y, 4)); // 0.6 * 4 = 2.4
      }
    }
  });

  it("mixes the two tones in proportion to the value across an 8x8 tile", () => {
    let upper = 0;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (ditherLevel(0.6, x, y, 4) === 3) upper++;
    expect(upper / 64).toBeCloseTo(0.4, 1);
  });

  it("repeats every 8 cells so the pattern stays fixed to the screen", () => {
    expect(ditherLevel(0.37, 3, 5, 4)).toBe(ditherLevel(0.37, 11, 13, 4));
  });
});

describe("easing", () => {
  it("starts at 0 and lands exactly at 1", () => {
    expect(easeOutExpo(0)).toBe(0);
    expect(easeOutExpo(1)).toBe(1);
    expect(easeInCubic(0)).toBe(0);
    expect(easeInCubic(1)).toBe(1);
  });

  it("covers most of the slide early, then decelerates", () => {
    expect(easeOutExpo(0.2)).toBeGreaterThan(0.75);
  });
});

describe("colour helpers", () => {
  it("formats rgba from hex", () => {
    expect(rgba("#ff4655", 0.5)).toBe("rgba(255,70,85,0.5)");
  });

  it("mixes two hex colours", () => {
    expect(mixHex("#000000", "#ffffff", 0.5)).toBe("rgb(128,128,128)");
    expect(mixHex("#102030", "#102030", 0.3)).toBe("rgb(16,32,48)");
  });

  it("builds a four-tone palette, darkest first, from an agent's colours", () => {
    const palette = paletteFor({ dim: "#000000", color: "#808080", hi: "#ffffff" });
    expect(palette).toEqual([null, "#000000", "rgb(64,64,64)", "#808080", "#ffffff"]);
  });
});

describe("pixelValue", () => {
  it("keeps dark clothing visible instead of dropping it", () => {
    expect(pixelValue(0, 0, 0)).toBeGreaterThan(0.1);
  });

  it("lifts saturated colours above greys of the same brightness", () => {
    expect(pixelValue(1, 0, 1)).toBeGreaterThan(pixelValue(0.5, 0.5, 0.5));
  });

  it("stays within 0–1", () => {
    expect(pixelValue(1, 1, 1)).toBeLessThanOrEqual(1);
  });
});

describe("waveValue", () => {
  it("stays within 0–1", () => {
    for (let i = 0; i < 200; i++) {
      const v = waveValue(i * 13, i * 7, 1.7, i * 0.1);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
  });

  it("drifts over time, which is what animates the background", () => {
    const at = (t: number) => Array.from({ length: 50 }, (_, i) => waveValue(i * 20, 100, 0.3, t));
    expect(at(0)).not.toEqual(at(2));
  });
});
