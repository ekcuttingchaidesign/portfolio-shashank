/* ============================================================================
   What sorting.js, sorting-room.js and sorting-wings.js all need.
   ========================================================================== */
import * as T from '../vendor/three-sorting.js';
export { T };

export const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a, b, k) => a + (b - a) * k;
export const ramp = (v, a, b) => clamp01((v - a) / (b - a));
export const smooth = k => k * k * (3 - 2 * k);
export const ss = (v, a, b) => smooth(ramp(v, a, b));
/* Exponential smoothing that does not care about the frame rate. */
export const follow = (cur, to, rate, dt) => to + (cur - to) * Math.exp(-rate * dt);

/* Light adds itself to whatever is behind it, including the page: rgb goes in,
   alpha is left alone, and a premultiplied canvas over the DOM does the rest. */
export const GLOW = {
  transparent: true, depthWrite: false,
  blending: T.CustomBlending, blendEquation: T.AddEquation,
  blendSrc: T.OneFactor, blendDst: T.OneFactor,
  blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor
};
/* And matter covers it. Colours are premultiplied. */
export const OVER = {
  transparent: true, depthWrite: false,
  blending: T.CustomBlending, blendEquation: T.AddEquation,
  blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor
};

export const NOISE = `
  float h1(float n) { return fract(sin(n) * 43758.5453); }
  float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h1(i), h1(i + 1.), f); }
  float h2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); }
  float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * n2(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= .5; } return s; }`;

/* A small seeded generator, so everything that is scattered lands in the same
   place on every load. */
export function seeded(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
