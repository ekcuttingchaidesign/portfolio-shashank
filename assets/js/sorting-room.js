/* ============================================================================
   The room the sorting happens in.

   A round floor and one tall pointed window, and he sits in front of it. That
   window is a letter. The house he belongs to is written along the wall in
   windows of the same shape, and the middle one of RAVENCLAW is the arch that
   has been behind him since he sat down. The hat tries three other names round
   it first, and the arch is in the way of every one of them.

   The letters are drawn here rather than set in a font, because they have to be
   that arch: every curve in them is an arc of the same pointed window. Each is a
   handful of straight strokes and arcs, measured into a distance field once per
   layout, so one texture gives the edge, the glass, the light round it, the
   shafts it throws and the patch it leaves on the floor, at any sharpness.
   ========================================================================== */
import { T, clamp01, GLOW, OVER, NOISE } from './sorting-kit.js';

/* ==========================================================================
   1 · THE ALPHABET
   --------------------------------------------------------------------------
   A glyph is a list of strokes in a box w wide and h tall, s thick. `box` is a
   straight one. `ring` is an arc, kept only on the near side of its cuts: each
   cut is [nx, ny, d], and what is kept has nx*x + ny*y <= d.
   ====================================================================== */
const rise = (R, w) => Math.sqrt(R * R - (R - w / 2) * (R - w / 2));

function glyph(ch, w, h, s) {
  const out = [], box = (x0, y0, x1, y1) => out.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: (x1 - x0) / 2, h: (y1 - y0) / 2 });
  const ring = (x, y, R, ...cut) => out.push({ x, y, R: R - s / 2, cut });
  /* A spot the width of the stroke, where two strokes meet: without it the field
     runs to nothing along the seam, and an outline draws the seam. */
  const joint = (x, y) => out.push({ x, y, R: 0, cut: [] });
  const waist = h * .47;
  /* A whole pointed arch, up or down, from x0 to x1. Returns its spring line. */
  const arch = (x0, x1, up, k = 1) => {
    const W = x1 - x0, R = W * k, r = rise(R, W), y = up ? h - r : r, m = (x0 + x1) / 2, v = up ? [0, -1, -y] : [0, 1, y];
    ring(x0 + R, y, R, [1, 0, m], v); ring(x1 - R, y, R, [-1, 0, -m], v);
    const t = Math.sqrt((R - s / 2) ** 2 - (R - W / 2) ** 2);
    joint(x0 + s / 2, y); joint(x1 - s / 2, y); joint(m, up ? y + t : y - t); return y;
  };
  /* A long blade of one, for the letters that are all point. */
  const blade = (x0, x1, up, tall) => arch(x0, x1, up, (tall * tall + (x1 - x0) ** 2 / 4) / (x1 - x0) ** 2);
  /* Half of one: from a stem on one side to a point over the other. */
  const half = (up, left, len = w) => {
    const r = len * 1.10, R = (r * r + len * len) / (2 * len), y = up ? h - r : r, v = up ? [0, -1, -y] : [0, 1, y];
    if (left) ring(R, y, R, [1, 0, len], v); else ring(w - R, y, R, [-1, 0, -(w - len)], v); joint(left ? s / 2 : w - s / 2, y); return y;
  };
  const bar = (y, x0 = s / 2, x1 = w - s / 2) => box(x0, y, x1, y + s * .86);
  /* The pinch in R, P and S: a quarter turn out of a stem into the waist. */
  const q = Math.min(w * .52, h * .16);
  const turnR = up => (joint(w - s / 2, up ? waist + q : waist + s - q), joint(w - q, waist + s / 2), 0) || ring(w - q, up ? waist + q : waist + s - q, q, [-1, 0, -(w - q)], up ? [0, 1, waist + q] : [0, -1, -(waist + s - q)]);
  const turnL = up => (joint(s / 2, up ? waist + q : waist + s - q), joint(q, waist + s / 2), 0) || ring(q, up ? waist + q : waist + s - q, q, [1, 0, q], up ? [0, 1, waist + q] : [0, -1, -(waist + s - q)]);
  let a, b;
  switch (ch) {
    case 'A': a = arch(0, w, true, 1.25); box(0, 0, s, a); box(w - s, 0, w, a); bar(h * .30); break;
    case 'N': a = arch(0, w, true); box(0, 0, s, a); box(w - s, 0, w, a); break;
    case 'V': a = blade(0, w, false, h * .86); box(0, a, s, h); box(w - s, a, w, h); break;
    case 'W': b = (w + s) / 2; a = blade(0, b, false, h * .74); blade(w - b, w, false, h * .74); box(0, a, s, h); box(b - s, a, b, h); box(w - s, a, w, h); break;
    case 'M': b = (w + s) / 2; a = blade(0, b, true, h * .40); blade(w - b, w, true, h * .40); box(0, 0, s, a); box(b - s, 0, b, a); box(w - s, 0, w, a);
      /* These two are only ever outlines, and as steep as this the seam shows. */
      for (const m of [b / 2, w - b / 2]) { const R = ((h * .4) ** 2 + b * b / 4) / b, c = R - b / 2, e = s * .17; box(m - e, a + Math.sqrt((R - s) ** 2 - c * c), m + e, h - e * c / (h * .4)); }
      break;
    case 'U': ring(w / 2, w / 2, w / 2, [0, 1, w / 2]); joint(s / 2, w / 2); joint(w - s / 2, w / 2); box(0, w / 2, s, h); box(w - s, w / 2, w, h); break;
    case 'C': a = half(true, true); b = half(false, true); box(0, b, s, a); break;
    case 'E': a = half(true, true); b = half(false, true); box(0, b, s, a); bar(waist, s / 2, w * .90); break;
    case 'F': a = half(true, true); box(0, 0, s, a); bar(waist, s / 2, w * .90); break;
    case 'L': b = half(false, true); box(0, b, s, h); break;
    case 'G': a = half(true, true); b = arch(0, w, false); box(0, b, s, a); box(w - s, b, w, waist); bar(waist - s * .86, w * .46, w); break;
    case 'D': a = half(true, false); b = half(false, false); box(0, s * .2, s, h - s * .2); box(w - s, b, w, a); break;
    case 'O': a = arch(0, w, true); b = arch(0, w, false); box(0, b, s, a); box(w - s, b, w, a); break;
    case 'P': case 'R':
      a = half(true, false); box(0, 0, s, h - s * .2); box(w - s, waist + q, w, a); turnR(true); box(s / 2, waist, w - q, waist + s);
      if (ch === 'R') { turnR(false); box(w - s, 0, w, waist + s - q); } break;
    case 'S': a = half(true, true); box(0, waist + q, s, a); turnL(true); box(q, waist, w - q, waist + s); turnR(false); b = half(false, false); box(w - s, b, w, waist + s - q); break;
    case 'H': box(0, 0, s, h); box(w - s, 0, w, h); bar(waist); break;
    case 'T': box(0, h - s, w, h); box((w - s) / 2, 0, (w + s) / 2, h); break;
    case 'Y': { const cut = h * .42, W = w, r = rise(W, W), y = cut + r, m = w / 2;
      ring(W, y, W, [1, 0, m], [0, 1, y]); ring(0, y, W, [-1, 0, -m], [0, 1, y]); joint(s / 2, y); joint(w - s / 2, y); joint(m, cut + s * .6); box(0, y, s, h); box(w - s, y, w, h); box((w - s) / 2, 0, (w + s) / 2, cut + s); break; }
    case 'I': box(0, 0, s, h); break;
  }
  return out;
}
/* How wide each is against the others. `I` is only ever a stroke. */
const WIDE = { W: 1.56, M: 1.56, E: .92, F: .88, L: .86, C: .94, T: .96, S: .96 };

function dist(g, x, y, s) {
  let d = 9;
  for (const p of g) {
    let e;
    if (p.R !== undefined) {
      e = Math.abs(Math.hypot(x - p.x, y - p.y) - p.R) - s / 2;
      for (const c of p.cut) e = Math.max(e, c[0] * x + c[1] * y - c[2]);
    } else {
      const a = Math.abs(x - p.x) - p.w, b = Math.abs(y - p.y) - p.h;
      e = Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0));
    }
    if (e < d) d = e;
  }
  return d;
}

/* ==========================================================================
   2 · THE WALL
   ====================================================================== */
export const WALL_Z = -2.15, FLOOR_Y = -.13, DAIS = 1.30;
export const BEND = 7;                // the wall is round, and this is its radius
const PAD = .22, D0 = -.08, D1 = .22; // the field's margin, and its range in metres

const HOUSES = {
  gryffindor: ['GRYFF', 'INDOR'], hufflepuff: ['HUFFL', 'EPUFF'],
  slytherin: ['SLYT', 'ERIN'], ravenclaw: ['RAVE', 'CLAW']
};
/* Or, where it does not guess, what it finds in his head on the way to that. */
const FINDS = { games: ['GAM', 'ES'], photos: ['PHO', 'TOS'], memes: ['MEM', 'ES'], ravenclaw: ['RAVE', 'CLAW'] };

const RANGE = `const float D0 = ${D0.toFixed(3)}, DR = ${(D1 - D0).toFixed(3)};`;
const LETTER_VERT = `
  attribute vec4 aAt;                 // where along the wall, order, seed, how far out (0..1)
  attribute vec2 aUv; attribute float aQ;
  uniform float uSink; varying vec2 vUv; varying vec3 vL; varying vec4 vAt; varying float vQ;
  void main() {
    float th = aAt.x / ${BEND.toFixed(1)}; vec3 n = vec3(-sin(th), 0., cos(th)), t = vec3(cos(th), 0., sin(th));
    float y = position.y;
    vec3 P = vec3(${BEND.toFixed(1)} * sin(th), 0., ${WALL_Z.toFixed(2)} + ${BEND.toFixed(1)} * (1. - cos(th))) + t * position.x;
    P.y = ${FLOOR_Y.toFixed(2)} + y - uSink;
    /* Thrown: every point of the window slides down its own ray to the floor. */
    P += aQ * max(y, 0.) * (n * 1.30 - vec3(0., 1., 0.));
    vUv = aUv; vL = vec3(position.xy, aAt.x + position.x); vAt = aAt; vQ = aQ;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(P, 1.);
  }`;
const LETTER_HEAD = `
  ${RANGE}
  uniform sampler2D uMap; uniform float uOn, uOff, uSoft, uTime, uFlash, uAmt, uH; uniform vec3 uCol, uInk;
  varying vec2 vUv; varying vec3 vL; varying vec4 vAt; varying float vQ;
  float field(vec2 uv) { return texture2D(uMap, uv).r * DR + D0; }
  float lit() { return smoothstep(0., .34, uOn * 1.12 - vAt.y * .78); }
  /* One light along the wall: white where he is, the house's own further off. */
  vec3 glass() { float a = vAt.w; vec3 c = mix(vec3(.80, .89, 1.), uCol * .74 + vec3(.20, .26, .28), smoothstep(.0, .55, a)); return mix(c, uCol * .86 + .02, smoothstep(.45, 1.05, a)); }`;
const LETTER_FRAG = `
  ${LETTER_HEAD}
  uniform vec2 uTexel; ${NOISE}
  void main() {
    float d = field(vUv), aa = fwidth(vL.y) * .75, k = lit(), y = vL.y / uH;
    vec3 c = vec3(0.);
    if (uOn > 0.) {
      float b = aa + uSoft, in0 = smoothstep(b, -b, d);
      /* The wall has a thickness. From the middle of the room you see the far
         side of each opening, so the glass is the letter less a sliver. */
      vec2 off = vec2(sign(vAt.x) * .022 * smoothstep(0., .4, vAt.w), .016);
      float in1 = smoothstep(b, -b, max(d, field(vUv + off * uTexel)));
      float front = k * 1.35, up = smoothstep(front, front - .34, y);
      vec3 g = glass();
      /* leaded: a bar every foot or so, and the panes are not all one blue */
      float pane = floor(vL.y / .285), bars = smoothstep(.0, .0045 + aa, abs(fract(vL.y / .285 + .5) - .5) * .285 - .003);
      float tone = .86 + .20 * h2(vec2(pane, floor(vAt.z * 97. + .5))) + .10 * sin(uTime * .7 + pane * 2.1 + vAt.z * 40.);
      float fall = mix(1.06, .80, smoothstep(.25, 1., y));
      vec3 face = g * tone * fall * mix(.52, 1., mix(bars, 1., smoothstep(0., .03, uSoft)));
      c = mix(g * .20 * in0, face, in1 / max(in0, 1e-3) * in0) * up;
      c += g * exp(-abs(d) / (.007 + aa)) * .30 * up * (1. - smoothstep(0., .03, uSoft));
      c += uCol * (exp(-max(d, 0.) / .045) * .30 + exp(-max(d, 0.) / .12) * .16) * up * (1. - in0);
      c += vec3(.75, .87, 1.) * exp(-pow((y - front + .15) * 7., 2.)) * in0 * (1. - smoothstep(.75, 1., k)) * .9;
      c *= uAmt * (1. + uFlash * .8);
    } else {
      /* A guess. The glass is dark and only the leading catches. */
      float n = n1(uTime * 9. + vAt.z * 50.), fl = smoothstep(.16, .5, n) * .55 + .45;
      float line = exp(-pow(d / (.0060 + aa * .8), 2.)), hz = exp(-max(d, 0.) / .05) * smoothstep(aa, -aa, -d);
      c = uInk * (line * .95 + hz * .16 + smoothstep(aa, -aa, d) * .07) * fl * uAmt * mix(1., .55, y);
    }
    float rim = smoothstep(${PAD.toFixed(2)}, .10, d);
    gl_FragColor = vec4(c * rim, 0.);
  }`;
/* The same letters again as light: a dozen of them sliding down to the floor,
   and one lying on it. Further from the window is softer. */
const SHAFT_FRAG = `
  ${LETTER_HEAD}
  void main() {
    float y = max(vL.y, 0.), away = vQ * y, k = lit();
    float b = .012 + away * .050 + uSoft, d = field(vUv), in0 = smoothstep(b, -b, d - away * .008);
    float a = FLOOR > .5 ? .40 * exp(-y * .55) : .030 * (1. - vQ) * (.35 + .65 * smoothstep(0., .25, vQ));
    gl_FragColor = vec4(mix(glass(), uCol, .45) * in0 * a * k * k * uAmt * (1. + uFlash), 0.);
  }`;

/* Where there are candles (sorting-hall.js), they light things. Each lamp is a clump
   of them: where it is, and how much. It is close, so it goes off quickly. */
export const LAMPS = 10;
export const LAMP_GLSL = `
  uniform vec4 uLamp[${LAMPS}];
  const vec3 FLAME = vec3(1.25, .74, .32);
  vec3 lamps(vec3 p, vec3 n) {
    float s = 0.;
    for (int i = 0; i < ${LAMPS}; i++) { vec3 L = uLamp[i].xyz - p; float q = dot(L, L); s += uLamp[i].w * max(dot(n, L) / sqrt(q) * .86 + .14, 0.) / (q + .10); }
    return s * FLAME;
  }`;
/* The window he is in front of. */
const ARCH_VERT = `varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
export const LANCET = `
  uniform vec4 uArch;                 // half the opening, spring line, arc centre, arc radius
  float lancet(vec2 p) { float x = abs(p.x); return p.y < uArch.y ? x - uArch.x : length(vec2(x + uArch.z, p.y - uArch.y)) - uArch.w; }`;
const ARCH_FRAG = `
  uniform vec3 uCol, uWarm; uniform float uAmt, uCast, uTime, uFlash, uRays, uSoft, uFrame, uTurn, uMoon; varying vec2 vP;
  ${NOISE} ${LANCET}
  #ifdef REAL
  uniform float uNear, uGauge;
  /* Craters: a wall that catches the light on the far side and loses it on the near. */
  float pits(vec2 p, float keep) {
    vec2 g = floor(p), f = p - g; float s = 0.;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 o = vec2(float(x), float(y)); float k = h2(g + o); if (k > keep) continue;
      vec2 v = f - o - .5 - (vec2(h2(g + o + 11.), h2(g + o + 23.)) - .5) * .7; float R = .10 + .30 * h2(g + o + 5.), d = length(v) / R;
      s += dot(v / R, vec2(.62, -.78)) * smoothstep(0., .8, d) * smoothstep(1.28, .92, d) - .22 * smoothstep(.9, .6, d) + .20 * exp(-pow((d - 1.08) * 7., 2.));
    }
    return s;
  }
  #endif
  void main() {
    vec2 p = vP; float d = lancet(p), aa = fwidth(p.y), in0 = smoothstep(aa + uSoft, -aa - uSoft, d);
    vec2 m = p - vec2(0., uMoon); float r = length(m), a = atan(m.x, m.y);
    /* sky: brightest where it meets the floor, and something moving in it */
    float mist = fbm(vec2(p.x * 1.6 + uTime * .035, p.y * 1.1 - uTime * .02));
    vec3 c = uCol * (.13 + .42 * exp(-p.y * 1.05) + .16 * mist);
    /* the moon, which is also a dial: a disc behind his head with a ring round
       it, cut into the hours */
    float R = uArch.x * .72; vec3 pale = mix(uCol, vec3(1.), .42);
    #ifdef REAL
    /* Or the moon. It is a long way behind the glass: from close to the window it is
       small in it, and it fills it only for someone across the room. */
    float Rm = R * uNear; vec2 q = (m - vec2(-.15, .10) * R * (1. - uNear)) / Rm; float rr = length(q), e = (.008 + uSoft) / Rm + fwidth(rr), disc = smoothstep(1. + e, 1. - e, rr), far_ = 1. - uNear;
    c *= 1. - .80 * far_;
    if (rr < 1.1) {
      float ball = sqrt(max(0., 1. - rr * rr)); vec2 b = q * (1. + .28 * (1. - ball));
      float seas = smoothstep(.40, .62, fbm(b * 1.55 + vec2(4.3, 7.9))), grain = fbm(b * 7. + 2.);
      float lit_ = (.80 - .37 * seas + .20 * (grain - .5)) * (.42 + .58 * pow(ball, .55)) + (pits(b * 2.6 + 3.7, .46) * .20 + pits(b * 6.3 + 9.1, .58) * .13) * (1. - .55 * seas) * (.35 + .65 * ball);
      float wisp = smoothstep(.46, .80, fbm(vec2(p.x * 1.1 - uTime * .030, p.y * 3.2 + 6.)));
      c = mix(c, mix(uCol, vec3(1.), mix(.46, .82, far_)) * max(lit_, 0.) * (1.30 - .26 * far_) * (1. - .42 * wisp) + uCol * mix(.20, .06, far_), disc);
    }
    c += uCol * exp(-max(rr - 1., 0.) * Rm * 3.4) * mix(.34, .20, far_) * (1. - disc);
    #else
    float disc = smoothstep(R + .008 + uSoft, R - .008 - uSoft, r), seas = smoothstep(.36, .66, fbm(m * 2.6 / R * .5 + 4.));
    c += pale * disc * (.30 + .34 * smoothstep(R * .35, R, r) - .13 * seas) + uCol * exp(-max(r - R, 0.) * 3.0) * .34;
    #endif
    float w = .0045 + aa * .7, tk = abs(fract((a + uTurn) / 6.2832 * 60.) - .5) / 60. * 6.2832 * r, hr = step(.5, fract(floor((a + uTurn) / 6.2832 * 60.) / 5. + .001) < .19 ? 1. : 0.);
    float ring = exp(-pow((r - R * 1.10) / w, 2.)) + exp(-pow((r - R * 1.27) / w, 2.)) * .8;
    ring += smoothstep(w * 1.6, 0., tk - .001) * step(R * mix(1.19, 1.13, hr), r) * step(r, R * 1.27) * .7;
    c += pale * ring * .34 * (1. - smoothstep(0., .03, uSoft));
    #ifdef REAL
    /* The dial round it, filling: how sure the hat is. */
    if (uGauge > 0.) {
      float ga = fract(a / 6.2832), on = smoothstep(uGauge + .002, uGauge - .002, ga), lane = smoothstep(w * 1.5, 0., abs(r - R * 1.185) - R * .030);
      float in_ = smoothstep(0., .025, uGauge), tip = in_ * exp(-pow((fract(ga - uGauge + .5) - .5) * 6.2832 * r / .05, 2.)) * exp(-pow((r - R * 1.185) / .05, 2.)) * step(uGauge, .999);
      c += (vec3(.62, .78, 1.) * lane * on * .95 + uCol * on * exp(-abs(r - R * 1.185) / (R * .10)) * .55 + vec3(1., .86, .68) * tip * 1.6) * (1. - smoothstep(0., .03, uSoft));
      float q4 = abs(fract(ga * 4. + .5) - .5) / 4. * 6.2832 * r, near_ = floor(ga * 4. + .5) / 4., got = step(near_, uGauge + .004) * step(.01, near_ + step(.999, uGauge));
      float gem = smoothstep(w, -w, q4 + abs(r - R * 1.185) - .030); c = mix(c, mix(uCol * .25, vec3(.90, .96, 1.), got), gem * in_ * (1. - smoothstep(0., .03, uSoft)));
    }
    #endif
    /* stars, where there is no moon */
    vec2 g = floor(p * 17.), f = fract(p * 17.) - .5; float h = h2(g);
    c += vec3(.85, .92, 1.) * step(.84, h) * exp(-dot(f + (vec2(h2(g + 3.), h2(g + 7.)) - .5) * .6, f + (vec2(h2(g + 3.), h2(g + 7.)) - .5) * .6) * 90.) * (.4 + .6 * sin(uTime * (1. + h * 3.) + h * 60.)) * (1. - disc) * smoothstep(.6, 1.6, p.y);
    c += pale * uFlash * .7;
    /* the opening's own thickness, down the sides */
    c = mix(c, uCol * .62, smoothstep(-.055, -.02, d) * .75);
    c *= in0;
    /* the stone round it: only the edge is ever seen */
    float line = exp(-pow(d / (.006 + aa * .7), 2.)), haze = exp(-max(d, 0.) / .10) * .20 + exp(-max(d, 0.) / .42) * .13;
    c += (pale * line * .75 + uCol * haze * (1. - in0)) * uFrame;
    /* what it lets into the room */
    float ray = n1(a * 5. + uTime * .16 + 40.) * n1(a * 11. - uTime * .11 + 90.);
    c += uCol * (exp(-r * r * .55) * .14 + ray * uRays * exp(-r * .70) * smoothstep(.1, .9, r) * .50 + uFlash * exp(-r * r * .5) * .5) * (1. - in0 * .6);
    c += uWarm * exp(-pow(length(p - vec2(1.5, .3)) * .95, 2.)) * .06;
    c *= uAmt * smoothstep(4.6, 2.4, abs(p.x)) * smoothstep(4.4, 3.0, p.y);
    gl_FragColor = vec4(c + (h2(gl_FragCoord.xy) - .5) / 255., in0 * uCast * (1. - uSoft));
  }`;

/* ==========================================================================
   3 · THE FLOOR
   --------------------------------------------------------------------------
   Two shallow steps, round, laid with a chart of the sky. The ring of it turns
   a quarter for each house the hat tries and stops when it has stopped.
   ====================================================================== */
const FLOOR_VERT = `varying vec3 vW; varying float vUpw; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vUpw = normal.y; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FLOOR_FRAG = `
  uniform vec3 uCol, uWarm; uniform float uAmt, uTime, uTurn, uStep, uFlash, uShow, uPat; varying vec3 vW; varying float vUpw;
  ${NOISE} ${LANCET}
  float ring(float r, float R, float w, float aa) { return smoothstep(w + aa, w * .4, abs(r - R)); }
  #ifdef HALL
  ${LAMP_GLSL}
  #endif
  void main() {
    vec2 p = vW.xz; float r = length(p), a = atan(p.x, p.y);
    vec3 pale = mix(uCol, vec3(1.), .30), c; float al = 1.;
    /* The window's light, lying on the stone in the window's shape. */
    float yy = (p.y - (${WALL_Z.toFixed(2)})) / 1.30, soft = .02 + yy * .085;
    float patch_ = smoothstep(soft, -soft, lancet(vec2(p.x, yy))) * smoothstep(-.05, .1, yy) * (1. / (1. + yy * .55));
    if (vUpw < .5) {
      /* A riser. It is lit along its top, and more to the left. */
      float side = p.x / max(r, .001);
      c = uCol * (.020 + .050 * smoothstep(.4, -1., side)) + uWarm * .030 * smoothstep(.2, 1., side);
    } else {
      float aa = fwidth(r), ax = fwidth(p.y);
      float slab = n2(p * 2.3) * .5 + n2(p * 9.) * .3 + .4;
      c = vec3(.010, .014, .034) * slab;
      c += uCol * patch_ * (.34 + .16 * slab) + pale * patch_ * .06;
      c += uCol * exp(-r * r * .55) * .055;
      if (uStep > 1.5) {
        /* the chart */
        float t = a + uTurn, on = (.16 + 1.10 * patch_) * uPat, blur = smoothstep(.0, .06, aa);
        float n60 = fract(t / 6.2832 * 60.), tick = smoothstep(.5 / 60. * 6.2832 * .16 + aa, 0., abs(n60 - .5) / 60. * 6.2832 * r);
        float five = step(fract(floor(t / 6.2832 * 60.) / 5. + .01), .19);
        float L = ring(r, 1.215, .010, aa) + ring(r, 1.02, .006, aa) + ring(r, .54, .006, aa) * .8;
        L += tick * step(mix(1.13, 1.05, five), r) * step(r, 1.215) * .8;
        /* a compass of sixteen, the long points and the short */
        float b = a - uTurn * .5, s1 = abs(fract(b / 6.2832 * 8. + .5) - .5) / 8. * 6.2832, s2 = abs(fract(b / 6.2832 * 8.) - .5) / 8. * 6.2832;
        float ray1 = s1 * r - .070 * (1. - (r - .54) / .48) , ray2 = s2 * r - .040 * (1. - (r - .54) / .28);
        L += (smoothstep(aa, -aa, ray1) * .28 + smoothstep(.006 + aa, 0., abs(ray1)) * .7) * step(.54, r) * step(r, 1.02);
        L += smoothstep(.005 + aa, 0., abs(ray2)) * .45 * step(.54, r) * step(r, .82);
        vec2 q = mat2(cos(uTurn), -sin(uTurn), sin(uTurn), cos(uTurn)) * p, g = floor(q * 13.), f = fract(q * 13.) - .5; float h = h2(g);
        L += step(.80, h) * smoothstep(.16, .0, length(f)) * step(r, 1.02) * (.6 + .6 * sin(uTime * 1.4 + h * 80.));
        c += mix(pale, uWarm * .9 + .1, ring(r, 1.215, .010, aa) * .55) * L * on * .62;
        /* its edge */
        c += mix(pale, uWarm, .30 + .5 * smoothstep(0., 1., p.x)) * smoothstep(${DAIS.toFixed(2)} - .016 - aa, ${DAIS.toFixed(2)} - .004, r) * (.22 + .5 * patch_);
      } else if (uStep > .5) {
        c += pale * smoothstep(${(DAIS + .30).toFixed(2)} - .014 - aa, ${(DAIS + .30).toFixed(2)} - .003, r) * (.12 + .45 * patch_);
        c *= 1. - .55 * exp(-(r - ${DAIS.toFixed(2)}) * 14.);
      } else {
        /* flags, going out into the dark */
        float cr = r * 1.15, band = floor(cr / .62), n = 10. + band * 7., fa = fract(a / 6.2832 * n + band * .37), joint = min(min(fa, 1. - fa) / n * 6.2832 * r, min(fract(cr / .62), 1. - fract(cr / .62)) * .54);
        c *= .75 + .5 * h2(vec2(floor(a / 6.2832 * n + band * .37), band)); c *= mix(.45, 1., smoothstep(.004, .018 + aa, joint));
        c *= 1. - .6 * exp(-max(r - ${(DAIS + .30).toFixed(2)}, 0.) * 9.);
        al = smoothstep(6.2, 2.6, length(p * vec2(1., 1.25)));
      }
    }
    #ifdef HALL
    /* There is a wall here, and the floor stops at it. */
    float out_ = ${BEND.toFixed(1)} - length(p - vec2(0., ${(WALL_Z + BEND).toFixed(2)})); if (out_ < 0.) discard;
    vec3 up = vUpw < .5 ? vec3(p.x / r, 0., p.y / r) : vec3(0., 1., 0.); float grain = n2(p * 2.3) * .4 + n2(p * 11.) * .3 + n2(p * 31.) * .2 + .45;
    if (uStep < .5) { float cr = r * 1.15, band = floor(cr / .62), n = 10. + band * 7., k = a / 6.2832 * n + band * .37, fa = fract(k), j = min(min(fa, 1. - fa) / n * 6.2832 * r, min(fract(cr / .62), 1. - fract(cr / .62)) * .54);
      grain *= (.72 + .5 * h2(vec2(floor(k), band))) * mix(.30, 1., smoothstep(.004, .020 + fwidth(r), j)); }
    c += (lamps(vW, up) * .42 + uCol * .034) * grain * smoothstep(0., .16, out_);
    #endif
    c *= uAmt * (1. + uFlash * .9);
    al *= uShow; gl_FragColor = vec4(c * al + (h2(gl_FragCoord.xy) - .5) / 255. * al, al);
  }`;

/* ==========================================================================
   4 · BUILDING IT
   ====================================================================== */
export function buildRoom(light, finds, hall) {
  const NAMES = hall ? { ravenclaw: HOUSES.ravenclaw } : finds ? FINDS : HOUSES;
  const g = new T.Group(), clock = { value: 0 }, arch = { value: new T.Vector4(1, 1, 1, 1) }, col = { value: new T.Color() }, warm = { value: new T.Color() };
  const frame = { value: .1 }, lamps = { value: Array.from({ length: LAMPS }, () => new T.Vector4()) };

  /* --- the floor --- */
  const slabs = [[7, 0, FLOOR_Y, -20], [DAIS + .30, .065, FLOOR_Y + .065, -19], [DAIS, .065, 0, -18]].map(([R, h, y, order], i) => {
    const m = new T.Mesh(new T.CylinderGeometry(R, R, Math.max(h, .001), 160, 1, false), new T.ShaderMaterial({ vertexShader: FLOOR_VERT, fragmentShader: (hall ? '#define HALL\n' : '') + FLOOR_FRAG, ...OVER, transparent: false, depthTest: false,
      uniforms: { uCol: col, uWarm: warm, uArch: arch, uLamp: lamps, uAmt: { value: 0 }, uTime: clock, uTurn: { value: 0 }, uStep: { value: i }, uFlash: { value: 0 }, uShow: { value: 0 }, uPat: { value: 1 } } }));
    m.position.y = y - Math.max(h, .001) / 2; m.renderOrder = order; g.add(m); return m;
  });

  /* --- the window --- */
  const win = new T.Mesh(new T.PlaneGeometry(9.4, 4.8), new T.ShaderMaterial({ vertexShader: ARCH_VERT, fragmentShader: (finds ? '#define REAL\n' : '') + ARCH_FRAG, ...OVER, transparent: false, depthTest: false,
    uniforms: { uArch: arch, uCol: col, uWarm: warm, uAmt: { value: 0 }, uCast: { value: 0 }, uTime: clock, uFlash: { value: 0 }, uRays: { value: 0 }, uSoft: { value: 0 }, uFrame: { value: 1 }, uTurn: { value: 0 }, uMoon: { value: 1.4 }, uNear: { value: 1 }, uGauge: { value: 0 } } }));
  win.geometry.translate(0, 2.4, 0); win.position.set(0, FLOOR_Y, WALL_Z - .02); win.renderOrder = -21; g.add(win);

  /* --- the names --- */
  const words = {}, N = light ? 8 : 14;
  for (const id in NAMES) {
    const u = { uMap: { value: null }, uTexel: { value: new T.Vector2() }, uOn: { value: 0 }, uSoft: { value: 0 }, uTime: clock, uFlash: { value: 0 }, uAmt: { value: 0 }, uH: { value: 2 }, uSink: { value: 0 }, uCol: col, uInk: { value: new T.Color() } };
    const geo = new T.InstancedBufferGeometry(), mk = (frag, count, order) => {
      const G = count === 1 && order === -15 ? geo : new T.InstancedBufferGeometry(), m = new T.Mesh(G, new T.ShaderMaterial({ vertexShader: LETTER_VERT, fragmentShader: frag, uniforms: u, side: T.DoubleSide, ...GLOW, transparent: false, depthTest: false }));
      m.frustumCulled = false; m.renderOrder = order; m.visible = false; g.add(m); return m;
    };
    const w = { u, face: mk(LETTER_FRAG, 1, -15), fill: 0 }; words[id] = w;
    if (id === 'ravenclaw') { w.floor = mk('#define FLOOR 1.\n' + SHAFT_FRAG, 1, -16); w.shaft = mk('#define FLOOR 0.\n' + SHAFT_FRAG, N, -14); }
  }
  let atlas = null, key = '';
  const at = { left: null, stack: false };

  /* L: { half: how far along the wall the name may run, either way
          top: how high, arch: how high the window behind him goes
          stack: a narrow window, so the name goes over the arch, not round it }
     All in metres. */
  /* How thick a letter can be drawn and still have a hole in it: a third of the
     narrowest there is, with that many of them to a side. */
  function stroke(room) {
    let s = .140;
    for (; s > .03; s -= .004) if (Object.values(NAMES).every(p => p.every(txt => unit(txt, room - s * 1.13, s, s * .98) > s * 2.9))) break;
    return s;
  }
  function unit(txt, wide, s, gap) {
    const I = [...txt].filter(c => c === 'I').length, rel = [...txt].reduce((n, c) => n + (c === 'I' ? 0 : WIDE[c] || 1), 0);
    return (wide - gap * (txt.length - 1) - I * s) / rel;
  }

  function lay(L) {
    const k = [L.stack, L.half.toFixed(2), L.top.toFixed(2), L.arch.toFixed(2)].join(); if (k === key) return; key = k;
    /* the opening he sits in */
    const aw = L.stack ? 1.26 : Math.min(1.80, 1.02 + L.half * .30), s = L.stack ? .052 : stroke(L.half - aw / 2), ah = L.arch, rk = L.stack ? 1 : .94;
    const fr = L.stack ? .03 : s, Ro = aw * rk, r = rise(Ro, aw);
    frame.value = fr; arch.value.set(aw / 2 - fr, ah - r, Ro - aw / 2, Ro - fr); win.material.uniforms.uMoon.value = L.stack ? ah - .80 : ah - 1.0;
    const y0 = L.stack ? ah + .06 : 0, H = L.top - y0, gap = L.stack ? s * 1.1 : s * .98;

    /* every letter's place, in metres along the wall */
    const rows = {};
    for (const id in NAMES) {
      const [a, b] = NAMES[id], out = rows[id] = [];
      const run = (txt, from, to) => {
        const I = [...txt].filter(c => c === 'I').length, rel = [...txt].reduce((n, c) => n + (c === 'I' ? 0 : WIDE[c] || 1), 0);
        const u = Math.min(L.stack ? .26 : .60, (to - from - gap * (txt.length - 1) - I * s) / rel), wide = rel * u + I * s + gap * (txt.length - 1);
        let x = from < 0 && !L.stack ? to - wide : L.stack ? -wide / 2 : from;
        for (const c of txt) { const w = c === 'I' ? s : (WIDE[c] || 1) * u; out.push({ c, w, h: H, x, y: y0 }); x += w + gap; }
      };
      if (L.stack) run(id === 'slytherin' ? 'SLYTHERIN' : id === 'ravenclaw' ? 'RAVENCLAW' : a + b, -L.half, L.half);
      else {
        run(a, -L.half, -aw / 2 - gap * 1.15);
        if (id === 'ravenclaw') out.push({ c: 'N', w: aw, h: ah, x: -aw / 2, y: 0, k: rk });
        run(b, aw / 2 + gap * 1.15, L.half);
      }
    }

    /* measured, once each, into one sheet */
    const K = L.stack ? 200 : light ? 100 : 128, cells = new Map(), W = 2048; let x = 0, y = 0, row = 0;
    for (const id in rows) for (const l of rows[id]) {
      const id2 = l.c + l.w.toFixed(3); l.cell = cells.get(id2);
      if (l.cell) continue;
      const cw = Math.ceil((l.w + PAD * 2) * K), ch = Math.ceil((l.h + PAD * 2) * K);
      if (x + cw > W) { x = 0; y += row; row = 0; }
      cells.set(id2, l.cell = { x, y, w: cw, h: ch, l }); x += cw; row = Math.max(row, ch);
    }
    const HH = y + row, px = new Uint8Array(W * HH).fill(255);
    for (const c of cells.values()) {
      const G = c.l.k ? archGlyph(c.l.w, c.l.h, s, c.l.k) : glyph(c.l.c, c.l.w, c.l.h, s);
      for (let j = 0; j < c.h; j++) for (let i = 0; i < c.w; i++)
        px[(c.y + j) * W + c.x + i] = clamp01((dist(G, (i + .5) / K - PAD, (j + .5) / K - PAD, s) - D0) / (D1 - D0)) * 255;
    }
    if (atlas) atlas.dispose();
    atlas = new T.DataTexture(px, W, HH, T.RedFormat, T.UnsignedByteType);
    atlas.minFilter = atlas.magFilter = T.LinearFilter; atlas.generateMipmaps = false; atlas.unpackAlignment = 1; atlas.needsUpdate = true;

    for (const id in rows) {
      const R = rows[id], n = R.length, P = new Float32Array(n * 12), U = new Float32Array(n * 8), A = new Float32Array(n * 16), I = [];
      const far = Math.max(...R.map(l => Math.abs(l.x + l.w / 2)));
      /* Lit from him outwards, both ways at once. */
      const near = R.map(l => Math.abs(l.x + l.w / 2)), rank = [...near].sort((a, b) => a - b);
      R.forEach((l, i) => {
        const cx = l.x + l.w / 2, a = [-l.w / 2 - PAD, -PAD], b = [a[0] + l.cell.w / K, a[1] + l.cell.h / K];
        [[a[0], a[1], 0, 0], [b[0], a[1], 1, 0], [b[0], b[1], 1, 1], [a[0], b[1], 0, 1]].forEach(([px_, py, uu, vv], j) => {
          const q = i * 4 + j; P.set([px_, py + l.y, 0], q * 3); U.set([(l.cell.x + uu * l.cell.w) / W, (l.cell.y + vv * l.cell.h) / HH], q * 2);
          A.set([cx, l.c === 'N' && l.k ? 0 : rank.indexOf(near[i]) / Math.max(1, n - 1), (i * .618 + .13) % 1, near[i] / far], q * 4);
        });
        I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
      });
      const w = words[id]; w.u.uMap.value = atlas; w.u.uTexel.value.set(K / W, K / HH); w.u.uH.value = y0 + H;
      for (const m of [w.face, w.floor, w.shaft]) {
        if (!m) continue; const G = m.geometry; G.dispose();
        G.setAttribute('position', new T.BufferAttribute(P, 3)); G.setAttribute('aUv', new T.BufferAttribute(U, 2)); G.setAttribute('aAt', new T.BufferAttribute(A, 4)); G.setIndex(I);
        const q = m === w.face ? [0] : m === w.floor ? [1] : Array.from({ length: N }, (_, i) => (i + .5) / N);
        G.setAttribute('aQ', new T.InstancedBufferAttribute(new Float32Array(q), 1)); G.instanceCount = q.length;
      }
    }
    const f = rows.ravenclaw[0]; at.left = onWall(f.x, y0 + H); at.stack = L.stack;
  }

  return { g, slabs, win, words, col, warm, clock, arch, frame, lamps, at, lay };
}
const archGlyph = (w, h, s, k) => {
  const R = w * k, r = rise(R, w), y = h - r, j = (x, yy) => ({ x, y: yy, R: 0, cut: [] });
  return [j(s / 2, y), j(w - s / 2, y), j(w / 2, y + Math.sqrt((R - s / 2) ** 2 - (R - w / 2) ** 2)), { x: R, y, R: R - s / 2, cut: [[1, 0, w / 2], [0, -1, -y]] }, { x: w - R, y, R: R - s / 2, cut: [[-1, 0, -w / 2], [0, -1, -y]] },
    { x: s / 2, y: y / 2, w: s / 2, h: y / 2 }, { x: w - s / 2, y: y / 2, w: s / 2, h: y / 2 }];
};
export function onWall(s, y) { const th = s / BEND; return new T.Vector3(BEND * Math.sin(th), FLOOR_Y + y, WALL_Z + BEND * (1 - Math.cos(th))); }
