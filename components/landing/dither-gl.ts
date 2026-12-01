import { Mesh, Program, Renderer, Texture, Triangle } from "ogl";
import type { Rect } from "@/lib/hero-scene";

/** px per dither dot, including its 1px gap (CSS px). */
export const DITHER_CELL = 3;

/** One agent figure to draw: which loaded image, where, and how visible (0 hides it). */
export type FigureLayer = { id: string; rect: Rect; fade: number; palette: number[] };

export type SceneFrame = {
  time: number;
  seed: number;
  waveGain: number;
  /** Palette for the background waves (the active agent's). */
  palette: number[];
  to?: FigureLayer | null;
  from?: FigureLayer | null;
  /** Centre and height (CSS px) of the light band sweeping down the figure; y < -1e4 turns it off. */
  glintY?: number;
  glintH?: number;
  /** Full-colour window around the pointer (CSS px). */
  pointer?: [number, number];
  reveal?: number;
  /** Figures fade out over the 120px above this y (CSS px); omit for no clip. */
  clipY?: number;
  radius?: number;
};

export type DitherScene = {
  /** Size of the drawing area in CSS px. */
  readonly width: number;
  readonly height: number;
  resize(): void;
  addImage(id: string, img: HTMLImageElement): void;
  hasImage(id: string): boolean;
  imageSize(id: string): [number, number] | null;
  render(frame: SceneFrame): void;
  destroy(): void;
};

const vertex = /* glsl */ `#version 300 es
in vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }
`;

const fragment = /* glsl */ `#version 300 es
precision highp float;
precision highp int;

uniform vec2 uSize;
uniform float uDpr;
uniform float uCell;
uniform float uTime;
uniform float uSeed;
uniform float uWaveGain;
uniform vec3 uPal[4];
uniform vec3 uPalTo[4];
uniform vec3 uPalFrom[4];
uniform sampler2D tTo;
uniform sampler2D tFrom;
uniform vec4 uRectTo;
uniform vec4 uRectFrom;
uniform float uFadeTo;
uniform float uFadeFrom;
uniform float uLodTo;
uniform float uLodFrom;
uniform float uGlintY;
uniform float uGlintH;
uniform vec2 uPointer;
uniform float uReveal;
uniform float uRadius;
uniform float uClipY;

out vec4 fragColor;

// 8x8 ordered dither threshold, same matrix as lib/dither.ts BAYER8.
float bayer(vec2 cell) {
  ivec2 p = ivec2(mod(cell, 8.0));
  int v = p.x ^ p.y;
  int m = ((v & 1) << 5) | ((p.y & 1) << 4) | ((v & 2) << 2) | ((p.y & 2) << 1) | ((v & 4) >> 1) | ((p.y & 4) >> 2);
  return (float(m) + 0.5) / 64.0;
}

float wave(vec2 p) {
  float f = sin(p.x * 0.01 + 2.4 * sin(p.y * 0.0055 + uSeed + uTime * 0.12) + uSeed * 3.0 - uTime * 0.35);
  float g = sin(p.x * 0.004 - p.y * 0.009 + uSeed * 1.3 + uTime * 0.08);
  return clamp(0.62 * pow(max(0.0, f), 3.0) * (0.35 + 0.65 * max(0.0, g + 0.4)), 0.0, 1.0);
}

// Brightness to dither for a pixel of agent art (see pixelValue in lib/dither.ts).
float tone(vec3 c) {
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  float sat = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
  return clamp(0.2 + 0.9 * lum + 0.3 * sat, 0.0, 1.0);
}

vec4 art(sampler2D t, vec4 r, float lod, vec2 p) {
  vec2 uv = (p - r.xy) / r.zw;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return vec4(0.0);
  vec4 c = textureLod(t, uv, lod);
  c.a *= 1.0 - smoothstep(uClipY - 120.0, uClipY, p.y);
  return c;
}

vec3 pick(vec3 pal[4], int level) {
  if (level == 1) return pal[0];
  if (level == 2) return pal[1];
  if (level == 3) return pal[2];
  return pal[3];
}

void main() {
  vec2 px = vec2(gl_FragCoord.x, uSize.y * uDpr - gl_FragCoord.y) / uDpr;
  vec2 cell = floor(px / uCell);
  vec2 local = px - cell * uCell;
  if (local.x >= uCell - 1.0 || local.y >= uCell - 1.0) { fragColor = vec4(0.0); return; }
  vec2 c = (cell + 0.5) * uCell;

  float v = wave(c) * uWaveGain * (0.3 + 0.7 * smoothstep(0.0, uSize.y, c.y));
  int pal = 0;

  if (uFadeFrom > 0.0) {
    vec4 f = art(tFrom, uRectFrom, uLodFrom, c);
    if (f.a > 0.05) { v = max(v * (1.0 - f.a), tone(f.rgb) * f.a * uFadeFrom); pal = 2; }
  }
  vec4 t = vec4(0.0);
  float ai = 0.0;
  if (uFadeTo > 0.0) {
    t = art(tTo, uRectTo, uLodTo, c);
    ai = t.a * uFadeTo;
    if (ai > 0.05) {
      float d = (c.y - uGlintY) / uGlintH;
      float glint = 0.22 * exp(-(d * d) / 0.0015);
      v = (tone(t.rgb) + glint) * ai + v * (1.0 - ai) * 0.3;
      pal = 1;
    }
  }

  float threshold = bayer(cell);
  // Full-colour window around the pointer, its edge dissolving through the dither.
  if (uReveal > 0.0 && ai > 0.05) {
    float m = uReveal * clamp((uRadius - distance(c, uPointer)) / (uRadius * 0.6), 0.0, 1.0);
    if (m > bayer(cell.yx)) { fragColor = vec4(t.rgb, 1.0); return; }
  }

  if (v <= 0.0) { fragColor = vec4(0.0); return; }
  float q = min(v, 1.0) * 4.0;
  int level = int(floor(q));
  if (q - floor(q) > threshold) level++;
  level = min(level, 4);
  if (level == 0) { fragColor = vec4(0.0); return; }
  vec3 color = pal == 1 ? pick(uPalTo, level) : (pal == 2 ? pick(uPalFrom, level) : pick(uPal, level));
  fragColor = vec4(color, 1.0);
}
`;

/**
 * A full-bleed WebGL canvas that dithers the agent art and background waves on the
 * GPU. Returns null where WebGL2 isn't available (old browsers, tests), in which case
 * the page just shows its gradient background.
 */
export function createDitherScene(container: HTMLElement): DitherScene | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  let probe: WebGL2RenderingContext | null = null;
  try {
    probe = canvas.getContext("webgl2", { alpha: true, antialias: false, premultipliedAlpha: false });
  } catch {
    probe = null;
  }
  if (!probe) return null;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const renderer = new Renderer({ canvas, webgl: 2, dpr, alpha: true, antialias: false, premultipliedAlpha: false });
  const gl = renderer.gl;
  gl.clearColor(0, 0, 0, 0);
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none";
  container.appendChild(canvas);

  const blank = () =>
    new Texture(gl, { image: new Uint8Array(4), width: 1, height: 1, generateMipmaps: false });
  const textures = new Map<string, { tex: Texture; w: number; h: number }>();
  const emptyTex = blank();

  const uniforms = {
    uSize: { value: [1, 1] },
    uDpr: { value: renderer.dpr },
    uCell: { value: DITHER_CELL },
    uTime: { value: 0 },
    uSeed: { value: 0 },
    uWaveGain: { value: 0.8 },
    uPal: { value: new Array(12).fill(0) },
    uPalTo: { value: new Array(12).fill(0) },
    uPalFrom: { value: new Array(12).fill(0) },
    tTo: { value: emptyTex },
    tFrom: { value: emptyTex },
    uRectTo: { value: [0, 0, 1, 1] },
    uRectFrom: { value: [0, 0, 1, 1] },
    uFadeTo: { value: 0 },
    uFadeFrom: { value: 0 },
    uLodTo: { value: 0 },
    uLodFrom: { value: 0 },
    uGlintY: { value: -1e5 },
    uGlintH: { value: 1 },
    uPointer: { value: [0, 0] },
    uReveal: { value: 0 },
    uRadius: { value: 140 },
    uClipY: { value: 1e5 },
  };
  const program = new Program(gl, { vertex, fragment, uniforms, transparent: false, depthTest: false, depthWrite: false });
  const mesh = new Mesh(gl, { geometry: new Triangle(gl), program });

  let width = 1;
  let height = 1;

  const layer = (
    l: FigureLayer | null | undefined,
    tex: { value: Texture },
    rect: { value: number[] },
    fade: { value: number },
    lod: { value: number },
    pal: { value: number[] },
  ) => {
    const entry = l ? textures.get(l.id) : undefined;
    if (!l || !entry || l.fade <= 0) {
      fade.value = 0;
      return;
    }
    tex.value = entry.tex;
    rect.value = [l.rect.x, l.rect.y, l.rect.w, l.rect.h];
    fade.value = l.fade;
    pal.value = l.palette;
    // Sample the mip level that matches one dither cell, so the dots stay stable.
    lod.value = Math.log2(Math.max(1, (DITHER_CELL * renderer.dpr * entry.w) / (l.rect.w * renderer.dpr)));
  };

  return {
    get width() {
      return width;
    },
    get height() {
      return height;
    },
    resize() {
      width = Math.max(1, container.clientWidth);
      height = Math.max(1, container.clientHeight);
      renderer.setSize(width, height);
      uniforms.uSize.value = [width, height];
    },
    addImage(id, img) {
      const tex = new Texture(gl, {
        image: img,
        flipY: false,
        generateMipmaps: true,
        minFilter: gl.LINEAR_MIPMAP_LINEAR,
        magFilter: gl.LINEAR,
      });
      textures.set(id, { tex, w: img.naturalWidth, h: img.naturalHeight });
    },
    hasImage: (id) => textures.has(id),
    imageSize(id) {
      const e = textures.get(id);
      return e ? [e.w, e.h] : null;
    },
    render(f) {
      uniforms.uTime.value = f.time;
      uniforms.uSeed.value = f.seed;
      uniforms.uWaveGain.value = f.waveGain;
      uniforms.uPal.value = f.palette;
      layer(f.to, uniforms.tTo, uniforms.uRectTo, uniforms.uFadeTo, uniforms.uLodTo, uniforms.uPalTo);
      layer(f.from, uniforms.tFrom, uniforms.uRectFrom, uniforms.uFadeFrom, uniforms.uLodFrom, uniforms.uPalFrom);
      uniforms.uGlintY.value = f.glintY ?? -1e5;
      uniforms.uGlintH.value = Math.max(1, f.glintH ?? 1);
      uniforms.uPointer.value = f.pointer ?? [0, 0];
      uniforms.uReveal.value = f.reveal ?? 0;
      uniforms.uRadius.value = f.radius ?? 140;
      uniforms.uClipY.value = f.clipY ?? 1e5;
      renderer.render({ scene: mesh });
    },
    destroy() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      canvas.remove();
    },
  };
}
