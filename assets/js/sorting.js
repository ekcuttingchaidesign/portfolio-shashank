/* ============================================================================
   The Sorting — the first stop in Outside Work, and what comes out of it.

   The page opens on a man at a desk, seen from behind. When the film pulls back
   out, his chair is empty. This is where he went.

   A thread leaves the clock at five: the part of the day that is his. It winds
   up round him and the hat eats it, which is how the hat finds out. It says the
   house, the house stands up behind him in letters the width of the window, and
   wings open at his back. One of them sweeps the frame and the next stop is
   behind it. From there on it is a Patronus: it flies ahead of the reader with
   the thread for a tail, climbs round each figure, and the figure is there when
   it has passed.

   What this file owns: one transparent WebGL canvas over .lw-world, and the few
   words that have to stick to things inside it. What it does not own: the
   camera, the blocks or the loop. outside.js has those, and calls frame() once
   per frame with where everything is, so the 3D can never disagree with the
   world it stands in.

   Loaded by outside.js with import() when the section comes near. If it never
   arrives (no WebGL, blocked, slow) every stop still stands: the markup already
   reads "I'm a Ravenclaw" and outside.js leaves a still picture on the block.

   The version before this one, with the sorting as the last stop and beside its
   copy, is sorting.v1.js, and outside-work-v1.html still runs it.
   ========================================================================== */

import * as T from '../vendor/three-sorting.js';

const V3 = T.Vector3;
const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const clamp = (v, m) => (v < -m ? -m : v > m ? m : v);
const lerp = (a, b, k) => a + (b - a) * k;
const ramp = (v, a, b) => clamp01((v - a) / (b - a));
const smooth = k => k * k * (3 - 2 * k);
const ss = (v, a, b) => smooth(ramp(v, a, b));
/* Frame-rate independent follow: the same feel at 60 and at 120. */
const follow = (cur, to, rate, dt) => lerp(to, cur, Math.exp(-rate * dt));

/* ==========================================================================
   1 · THE SCRIPT
   --------------------------------------------------------------------------
   `q` is the stop's own dwell, 0 to 1, over about 260vh. `w` is the way out of
   it, 0 to 1, over the 72vh that follow. Everything is placed on those two
   here, so re-timing the scene is editing this block.
   ====================================================================== */
const Q = {
  drop:  [.02, .15],          // the hat comes down
  gryffindor: [.17, .30],
  hufflepuff: [.30, .43],
  slytherin:  [.43, .56],
  weigh: [.56, .77],          // it asks about after five
  eat:   [.62, .755],         // and finds out
  shout: .77,                 // and says it. Played from here, not scrubbed
  wings: [.87, .985]          // they open behind him
};
/* Three swallows, as fractions of `eat`: games, photos, memes. */
const BITE = [.24, .52, .80];
const W = {
  lift:  [0, .42],            // the eagle comes up over him, and over us
  sweep: [.19, .86],          // its wing crosses the window
  swap:  .525,                 // full cover: one world goes, the next is there
  back:  .54                  // and it is already flying on ahead
};

/* light: the colour behind him on the left. warm: the one on the right. name:
   the light in the letters. top/left/right: the three faces of every block in
   frame. `none` is the site's own green, lit by the blue that was behind the
   monitor in the first frame of the page. Slytherin keeps the green too. That
   is the joke. */
const HOUSE = {
  none:       { light: [.34, .50, 1.0],  warm: [1.0, .46, .22], top: '#57C74B', left: '#12784C', right: '#043821' },
  gryffindor: { light: [1.0, .17, .10],  warm: [1.0, .62, .18], top: '#D2402C', left: '#841A18', right: '#3A090D' },
  hufflepuff: { light: [1.0, .66, .12],  warm: [1.0, .84, .40], top: '#EDB52F', left: '#99690F', right: '#3D2A06' },
  slytherin:  { light: [.12, .88, .40],  warm: [.70, .95, .80], top: '#57C74B', left: '#12784C', right: '#043821' },
  ravenclaw:  { light: [.20, .42, 1.0],  warm: [1.0, .60, .28], top: '#4470F2', left: '#1C3CA8', right: '#0A1950' }
};
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
for (const k in HOUSE) for (const f of ['top', 'left', 'right']) HOUSE[k][f] = hex(HOUSE[k][f]);

const houseAt = q =>
  q < Q.gryffindor[0] ? 'none' : q < Q.gryffindor[1] ? 'gryffindor' :
  q < Q.hufflepuff[1] ? 'hufflepuff' : q < Q.slytherin[1] ? 'slytherin' :
  q < Q.shout ? 'none' : 'ravenclaw';

/* ==========================================================================
   2 · SHADERS
   ====================================================================== */

/* Light adds itself to whatever is behind it, including the page: rgb goes in,
   alpha is left alone, and a premultiplied canvas over the DOM does the rest. */
const GLOW = {
  transparent: true, depthWrite: false,
  blending: T.CustomBlending, blendEquation: T.AddEquation,
  blendSrc: T.OneFactor, blendDst: T.OneFactor,
  blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor
};

/* Every line here, the thread and each barb of the eagle, is the same ribbon:
   expanded in screen space so it is N pixels wide at any depth, with a hot core
   and a soft skirt. That skirt is the bloom. There is no post-processing pass. */
const RIBBON_VERT = `
  attribute vec3 aPrev; attribute vec3 aNext;
  attribute float aSide; attribute float aU; attribute float aW;
  attribute vec4 aMeta;            // seed, order, tint, wing
  uniform vec2 uRes; uniform float uPx; uniform float uTime;
  varying float vSide; varying float vU; varying float vA; varying float vTint; varying float vSeed;
  PLACE
  void main() {
    vA = 1.;
    vec3 p = place(position, aU);
    float keep = vA;
    vec3 a = place(aPrev, aU - UEPS), b = place(aNext, aU + UEPS);
    vA = keep;
    mat4 m = projectionMatrix * modelViewMatrix;
    vec4 c = m * vec4(p, 1.), ca = m * vec4(a, 1.), cb = m * vec4(b, 1.);
    vec2 d = (cb.xy / cb.w - ca.xy / ca.w) * uRes;
    float L = length(d); d = L > 1e-4 ? d / L : vec2(1., 0.);
    c.xy += vec2(-d.y, d.x) * aSide * aW * uPx / uRes * 2. * c.w;
    gl_Position = c;
    vSide = aSide; vU = aU; vTint = aMeta.z; vSeed = aMeta.x;
  }`;

const FORM = `
  uniform float uForm, uFlap, uLag, uFade, uSoar; uniform vec3 uSrc;
  /* One wing beat: the arm turns at the shoulder, the hand follows late. Held
     up like a crest it beats in its own plane; flying (uSoar) it beats up and
     down through the air. */
  vec3 wing(vec3 p, float isWing) {
    float up = 1. - uSoar;
    if (isWing < .5) return p + vec3(0., uFlap * .035 * up, 0.);
    float s = p.x < 0. ? -1. : 1.; vec2 o = vec2(.12, .14), q = vec2(abs(p.x), p.y) - o;
    float a = uFlap * .30 * up; q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q;
    float w = smoothstep(.62, 1.7, abs(p.x)); vec2 o2 = vec2(.7, .45), r = q - o2;
    a = uLag * .42 * w * up; r = mat2(cos(a), sin(a), -sin(a), cos(a)) * r; q = r + o2;
    float X = q.x + o.x, z = p.z + uLag * .22 * w * up;
    a = (uFlap * .62 + .16 + uLag * .40 * smoothstep(.5, 1.6, X)) * uSoar;
    return vec3(s * X * cos(a), q.y + o.y, z + X * sin(a));
  }
  /* Out of the hat's mouth, round once, and into place. */
  vec3 form(vec3 t, float u, vec4 meta) {
    float e = clamp((uForm - meta.y * .46 - (1. - u) * .10) / .44, 0., 1.);
    e = 1. - pow(1. - e, 3.);
    vec3 p = mix(uSrc, wing(t, meta.w), e);
    float a = (1. - e) * (5. + meta.x * 5.) + meta.x * 6.283, r = sin(3.1416 * e) * (.22 + .55 * meta.x);
    p += vec3(cos(a) * r, sin(a * .7) * r * .5, sin(a) * r);
    vA = smoothstep(0., .45, e) * uFade;
    return p;
  }`;

const EAGLE_VERT = RIBBON_VERT.replace(/UEPS/g, '.06').replace('PLACE', FORM + `
  vec3 place(vec3 t, float u) {
    vec3 p = form(t, u, aMeta);
    p.xy += vec2(sin(uTime * 1.3 + aMeta.x * 40.), cos(uTime * 1.1 + aMeta.x * 31.)) * .010 * u * aMeta.w;
    return p;
  }`);

/* Blue and bronze while it is the house's eagle. uGhost turns it to the silver
   of a Patronus, which is the same bird with the heraldry let go. */
const EAGLE_FRAG = `
  uniform float uTime, uForm, uGhost;
  varying float vSide; varying float vU; varying float vA; varying float vTint; varying float vSeed;
  void main() {
    float v = abs(vSide);
    float core = smoothstep(.46, .06, v), skirt = pow(1. - v, 2.6);
    vec3 blue = mix(vec3(.10, .24, .95), vec3(.50, .74, 1.), vU), bronze = vec3(1., .50, .14);
    blue = mix(blue, mix(vec3(.24, .46, .96), vec3(.74, .90, 1.), vU), uGhost);
    float tint = vTint * (1. - uGhost * .92);
    vec3 c = mix(blue, bronze, tint);
    /* A shine that runs root to tip, each barb on its own clock. */
    float run = fract(uTime * .22 + vSeed * 3.) * 2.2 - .6;
    float shine = exp(-pow((vU - run) * 5., 2.));
    c = c * skirt * (.26 + .10 * uGhost) + mix(c, vec3(1.), (.22 + .5 * shine) * (1. - .75 * tint)) * core * (.44 + shine * .8);
    float ends = smoothstep(0., .06, vU) * smoothstep(1., .80, vU);
    gl_FragColor = vec4(c * vA * ends, 0.);
  }`;

const THREAD_VERT = RIBBON_VERT.replace(/UEPS/g, '0.').replace('PLACE', `
  uniform vec3 uEnd; uniform vec2 uPin;
  vec3 place(vec3 t, float u) {
    /* Never quite still, but pinned where it is held: the hat's lip, or the
       eagle's tail. */
    float held = smoothstep(uPin.x, uPin.y, u), loose = 1. - held;
    t.y += sin(t.x * .011 + uTime * 1.1) * 5. * loose;
    t.x += cos(t.y * .013 - uTime * .9) * 4. * loose;
    return t + uEnd * held;
  }`);

const THREAD_FRAG = `
  uniform float uTime, uHead, uTail, uFade, uLong; uniform vec3 uHot;
  varying float vSide; varying float vU; varying float vA; varying float vTint; varying float vSeed;
  void main() {
    if (vU > uHead || vU < uTail) discard;
    float v = abs(vSide), back = uHead - vU;
    float fade = smoothstep(uLong, uLong * .55, back) * smoothstep(uTail, uTail + .004, vU);
    float hot = exp(-back * 90.);
    float pulse = pow(.5 + .5 * sin(vU * 210. - uTime * 3.2), 12.);
    vec3 silver = vec3(.62, .76, 1.);
    vec3 c = mix(silver, uHot, hot);
    float core = smoothstep(.26, 0., v), skirt = pow(1. - v, 2.6);
    c = c * skirt * (.26 + .5 * hot + .22 * pulse) + mix(c, vec3(1.), .6) * core * (.62 + .5 * pulse + hot);
    gl_FragColor = vec4(c * fade * uFade, 0.);
  }`;

/* Round soft lights: the spark at the thread's head, the three knots, the hat's
   mouth. A handful of points moved from JS. */
const SPARK_VERT = `
  attribute float aSize; attribute vec3 aCol; varying vec3 vC;
  uniform float uPx;
  void main() { vC = aCol; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = aSize * uPx; }`;
const SPARK_FRAG = `
  varying vec3 vC;
  void main() {
    vec2 p = gl_PointCoord * 2. - 1.; float r = length(p); if (r > 1.) discard;
    float g = pow(1. - r, 3.) * .55 + smoothstep(.16, .05, r);
    /* four thin rays, the way a small light catches a lens */
    g += (exp(-abs(p.x) * 34.) + exp(-abs(p.y) * 34.)) * pow(1. - r, 4.) * .5;
    gl_FragColor = vec4(vC * g, 0.);
  }`;

/* Motes. Half are the eagle's: they fly the same path as its barbs and then
   drift off them. */
const DUST_VERT = `
  attribute vec4 aMeta; attribute float aU; uniform float uTime, uPx; varying float vA; varying float vTint;
  ${FORM}
  void main() {
    vA = 1.; vec3 p = form(position, aU, aMeta);
    float life = fract(uTime * (.05 + .07 * aMeta.x) + aMeta.x * 17.);
    vec3 dir = vec3(sin(aMeta.x * 91.), .55 + .5 * cos(aMeta.x * 57.), cos(aMeta.x * 73.));
    p += dir * life * .34 * smoothstep(.55, 1., uForm);
    vA *= sin(3.1416 * life) * (.45 + .55 * sin(uTime * 3. + aMeta.x * 200.));
    vTint = aMeta.z;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
    gl_PointSize = (1.6 + 4.2 * fract(aMeta.x * 13.7)) * uPx;
  }`;
const DUST_FRAG = `
  varying float vA; varying float vTint;
  void main() {
    float r = length(gl_PointCoord * 2. - 1.); if (r > 1.) discard;
    vec3 c = mix(vec3(.55, .74, 1.), vec3(1., .68, .36), vTint);
    gl_FragColor = vec4(c * pow(1. - r, 2.) * max(vA, 0.) * 1.3, 0.);
  }`;


/* The same motes, a hundred times the size and a hundredth the light: the mist
   a Patronus is made of. */
const MIST_VERT = DUST_VERT.replace(/gl_PointSize = .*;/, 'gl_PointSize = (46. + 90. * fract(aMeta.x * 13.7)) * uPx * uMist;').replace('varying float vA;', 'uniform float uMist; varying float vA;');
const MIST_FRAG = `
  varying float vA; varying float vTint;
  void main() {
    float r = length(gl_PointCoord * 2. - 1.); if (r > 1.) discard;
    gl_FragColor = vec4(vec3(.18, .32, .80) * pow(1. - r, 2.2) * max(vA, 0.) * .13, 0.);
  }`;

const NOISE = `
  float h1(float n) { return fract(sin(n) * 43758.5453); }
  float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h1(i), h1(i + 1.), f); }
  float h2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); }`;

/* What he is a silhouette AGAINST. A light directly behind his shoulders, a
   shaft from above that lands on the hat, and for the verdict, rays. He is
   near-black, so his edge is only ever as good as what is behind it. */
const BACK_VERT = `varying vec2 vM; void main() { vM = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const BACK_FRAG = `
  uniform vec3 uCol, uWarm; uniform float uAmt, uBeam, uRays, uTime, uFlash; varying vec2 vM;
  ${NOISE}
  void main() {
    vec2 p = vM; float r = length(p * vec2(1., .94)), a = atan(p.x, p.y);
    float g = exp(-r * r * 2.3) * .60 + exp(-r * r * .62) * .24 + exp(-r * r * .20) * .07;
    /* the shaft: narrow at the top, soft-edged, with dust turning in it */
    float w = .20 + (3.0 - p.y) * .20, x = p.x / w;
    float dust = .72 + .5 * n2(vec2(p.x * 5. + uTime * .10, p.y * 2.2 - uTime * .16)) * n2(vec2(p.x * 11., p.y * 5. + uTime * .22));
    float beam = exp(-x * x * 2.1) * smoothstep(-1.5, 2.1, p.y) * (.55 + .45 * n1(x * 3.4 + 7. + uTime * .05)) * dust;
    float ray = n1(a * 5. + uTime * .16 + 40.) * n1(a * 11. - uTime * .11 + 90.);
    float rays = ray * uRays * exp(-r * .62) * smoothstep(.02, .7, r) * .95;
    vec3 c = uCol * (g + rays + uFlash * exp(-r * r * .55) * .9) * uAmt;
    c += mix(uCol, vec3(1.), .38) * beam * uBeam * .30;
    c += uWarm * exp(-pow(length(p - vec2(1.15, -.55)) * 1.05, 2.)) * .085 * uAmt;
    c *= smoothstep(6.6, 3.4, abs(p.x)) * smoothstep(-3.2, -1.2, p.y);
    /* A dither the width of one 8-bit step: this is a very dark gradient over
       a very large area, and it bands without it. */
    gl_FragColor = vec4(c + (h2(gl_FragCoord.xy) - .5) / 255., 0.);
  }`;

/* The top face of his block, in the sheet's units, for anything that lies on
   it. Two things do: the light at his feet, and his shadow, which falls toward
   us because everything that lights him is behind him. */
const FACE_CLIP = `
  uniform vec4 uTopA, uTopB; varying vec2 vS;
  float side(vec2 a, vec2 b) { return (b.x - a.x) * (vS.y - a.y) - (b.y - a.y) * (vS.x - a.x); }
  void clipFace() { if (side(uTopA.xy, uTopA.zw) < 0. || side(uTopA.zw, uTopB.xy) < 0. || side(uTopB.xy, uTopB.zw) < 0. || side(uTopB.zw, uTopA.xy) < 0.) discard; }`;
const POOL_VERT = `varying vec2 vS; void main() { vS = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const POOL_FRAG = `
  uniform vec3 uCol; uniform float uAmt, uR; ${FACE_CLIP}
  void main() { clipFace(); float r = length(vS * vec2(1., 1.72) - vec2(0., -.10 * uR)) / uR; gl_FragColor = vec4(uCol * (exp(-r * r * 2.4) * .50 + exp(-r * r * .8) * .10) * uAmt, 0.); }`;

const DIM_FRAG = `
  uniform float uAmt, uR; ${FACE_CLIP}
  bool onTop() { return side(uTopA.xy, uTopA.zw) >= 0. && side(uTopA.zw, uTopB.xy) >= 0. && side(uTopB.xy, uTopB.zw) >= 0. && side(uTopB.zw, uTopA.xy) >= 0.; }
  void main() { float r = length(vS * vec2(1., 1.72)) / uR; gl_FragColor = vec4(0., 0., 0., uAmt * (onTop() ? mix(.06, .66, smoothstep(.18, 1.02, r)) : .46)); }`;

/* The wing that changes the scene. Not the eagle's own wing scaled up: that is
   a drawing in line, and a line drawing cannot hide a page. This is a fan of
   feathers hinged off the bottom right corner, three rows deep, wide enough to
   fill the window at the middle of its beat. In front of it the old world; in
   the gaps between its last feathers, the new one. */
const WING_FRAG = `
  uniform float uW, uTime, uAsp; varying vec2 vP;
  ${NOISE}
  /* one row of feathers: across is -1..1 over a feather, id is which */
  void row(float phi, float n, out float across, out float id) { float x = phi * n; id = floor(x); across = fract(x) * 2. - 1.; }
  void main() {
    vec2 hinge = vec2(uAsp + .18, -.34), d = vec2(vP.x * uAsp, vP.y) - hinge;
    float r = length(d), th = degrees(atan(d.y, d.x)); if (th < 0.) th += 360.;
    float SPAN = 132.;
    /* The beat eases at both ends and is fastest across the middle. */
    float lead = mix(82., 318., uW);
    float bow = 9. * (r - 1.) - 4. * sin(r * 2.2);                 // feathers are not spokes
    float phi = 1. - (lead - th + bow) / SPAN;                     // 0 at the last feather, 1 at the leading edge
    vec3 col = vec3(0.); float a = 0.;

    float ahead = phi - 1.;
    if (ahead > 0.) {
      /* light thrown in front of the leading edge */
      col += vec3(.22, .42, 1.) * exp(-ahead * 26.) * .85 + vec3(.6, .8, 1.) * exp(-ahead * 120.);
    } else if (phi > -.02) {
      float ac, id;
      /* primaries */
      row(phi, 17., ac, id);
      float open = smoothstep(.24, .0, phi), rnd = h1(id * 3.1 + 2.);
      float half_ = mix(1.04, .50 - .22 * rnd, open);
      float aa = fwidth(phi) * 17. * 2.5, in1 = 1. - smoothstep(half_ - max(.05, aa), half_, abs(ac));
      float fa = ac / max(half_, .2);
      float shaft = exp(-pow((fa + .22) * 26., 2.));
      float barb = .5 + .5 * sin((r * 150. - abs(fa + .22) * 26.) + rnd * 6.);
      float edge = smoothstep(.80, .99, abs(fa));
      float glint = exp(-pow((r - fract(uTime * .10 + rnd) * 3.4 + .3) * 2.6, 2.));
      float lit = .35 + .65 * smoothstep(-1., 1., fa);
      vec3 deep = mix(vec3(.010, .022, .085), vec3(.045, .110, .42), lit * (.55 + .45 * barb));
      vec3 c = deep + vec3(.30, .52, 1.) * (edge * .34 + shaft * .75) + vec3(.55, .78, 1.) * barb * lit * (.05 + .34 * glint);
      a = in1; col = c * in1;
      /* the gap's own light, so a feather's edge is not cut out with scissors */
      col += vec3(.20, .40, 1.) * (1. - in1) * exp(-(abs(ac) - half_) * 9.) * .5;
      /* two rows of coverts over their roots */
      for (int k = 0; k < 2; k++) {
        float fk = float(k), n = 25. + fk * 11., R = .98 - fk * .42;
        row(phi + .013 * fk, n, ac, id); rnd = h1(id * 5.7 + fk * 17.);
        float tip = R * (1. + .10 * rnd) - ac * ac * .085, on = (1. - smoothstep(tip - .014, tip, r)) * smoothstep(-.01, .05, phi - .10 - .05 * rnd);
        float e2 = exp(-pow((r - tip) * 30., 2.)), sh = exp(-pow((ac + .15) * 16., 2.));
        lit = .4 + .6 * smoothstep(-1., 1., ac); barb = .5 + .5 * sin(r * 190. - abs(ac + .15) * 22.);
        c = mix(vec3(.016, .034, .125), vec3(.070, .150, .52), lit * (.6 + .4 * barb)) + vec3(.40, .62, 1.) * (e2 * .55 + sh * .42) + vec3(1., .55, .20) * e2 * .16 * (1. - fk);
        /* the row above drops a shadow on the row below */
        col *= 1. - .55 * exp(-max(r - tip, 0.) * 16.) * smoothstep(0., .1, phi) * (1. - on);
        col = mix(col, c, on); a = max(a, on);
      }
      /* the arm, all light */
      float arm = smoothstep(.90, 1., phi);
      col += vec3(.45, .68, 1.) * pow(arm, 3.) * .9; a = max(a, arm);
      float mist = n2(vec2(th * .09, r * 2.4 - uTime * .4)) * n2(vec2(th * .21 + 9., r * 5.));
      col += vec3(.20, .36, .95) * mist * .34 * a;
    } else {
      col += vec3(.16, .32, .9) * exp((phi + .02) * 30.) * .5;
    }
    /* It leaves him blue. It is a Patronus, and silver, by the time it has gone. */
    float sil = smoothstep(.30, .78, uW), L = dot(col, vec3(.24, .46, .30));
    col = mix(col, L * vec3(1.02, 1.42, 1.86) + vec3(.02, .035, .06) * a, sil * .82);
    gl_FragColor = vec4(col, a);
  }`;
const WING_VERT = `varying vec2 vP; void main() { vP = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;

/* A figure before it is there: its outline and its brightest lines in the
   eagle's light, given up from the feet as the eagle climbs. outside.js masks
   the real picture in from below by the same number. */
const GHOST_FRAG = `
  uniform sampler2D map; uniform float uRev, uAmt, uTime; uniform vec2 uTexel; varying vec2 vUv;
  void main() {
    vec4 t = texture2D(map, vUv); vec2 o = uTexel * 2.5;
    float e = abs(t.a - texture2D(map, vUv + vec2(o.x, 0.)).a) + abs(t.a - texture2D(map, vUv - vec2(o.x, 0.)).a) + abs(t.a - texture2D(map, vUv + vec2(0., o.y)).a) + abs(t.a - texture2D(map, vUv - vec2(0., o.y)).a);
    float y = mix(-.06, 1.10, uRev), above = smoothstep(y - .02, y + .07, vUv.y);
    float line = exp(-pow((vUv.y - y) * 15., 2.)), lum = dot(t.rgb, vec3(.33)) * t.a;
    float shim = .72 + .28 * sin(vUv.y * 42. - uTime * 3.);
    float g = above * (e * .55 + lum * .34 * shim + t.a * .045) + t.a * line * (.55 + .6 * lum);
    gl_FragColor = vec4(mix(vec3(.24, .46, 1.), vec3(.78, .92, 1.), line) * g * uAmt, 0.);
  }`;
const GHOST_VERT = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;

/* ==========================================================================
   3 · RIBBON GEOMETRY
   ====================================================================== */
function ribbons(strands) {
  let nv = 0, ni = 0;
  for (const s of strands) { nv += s.pts.length * 2; ni += (s.pts.length - 1) * 6; }
  const P = new Float32Array(nv * 3), A = new Float32Array(nv * 3), B = new Float32Array(nv * 3);
  const S = new Float32Array(nv), U = new Float32Array(nv), W = new Float32Array(nv), M = new Float32Array(nv * 4);
  const I = new Uint32Array(ni);
  let v = 0, k = 0;
  for (const s of strands) {
    const n = s.pts.length;
    for (let i = 0; i < n; i++) {
      const p = s.pts[i], a = s.pts[Math.max(0, i - 1)], b = s.pts[Math.min(n - 1, i + 1)];
      for (let side = -1; side <= 1; side += 2) {
        P.set([p.x, p.y, p.z], v * 3); A.set([a.x, a.y, a.z], v * 3); B.set([b.x, b.y, b.z], v * 3);
        S[v] = side; U[v] = s.u ? s.u[i] : i / (n - 1); W[v] = s.w;
        M.set(s.meta, v * 4); v++;
      }
      if (i) { const q = v - 4; I.set([q, q + 1, q + 2, q + 2, q + 1, q + 3], k); k += 6; }
    }
  }
  const g = new T.BufferGeometry();
  const at = (n, arr, c) => g.setAttribute(n, new T.BufferAttribute(arr, c));
  at('position', P, 3); at('aPrev', A, 3); at('aNext', B, 3); at('aSide', S, 1);
  at('aU', U, 1); at('aW', W, 1); at('aMeta', M, 4); g.setIndex(new T.BufferAttribute(I, 1));
  return g;
}

/* A small seeded generator, so the eagle has the same feathers on every load. */
function seeded(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ==========================================================================
   4 · THE EAGLE
   --------------------------------------------------------------------------
   Drawn, not modelled: an arm curve per wing, feathers hung along it from the
   tertials by the body to the primaries at the tip, two rows of coverts over
   their roots, a fanned tail, scales down the chest and a head in profile. A
   feather is three threads: the shaft and its two edges. `lite` is the same bird
   for when it is a hand high: shafts only, and fewer of them.
   ====================================================================== */
function buildEagle(lite) {
  const rnd = seeded(7), out = [];
  const add = (pts, tint, order, wing, w = 2.4) => out.push({ pts, w, meta: [rnd(), order, tint, wing] });
  const feather = (root, ang, len, wid, bend, tint, order, wing, s, z0) => {
    const N = 20, mid = [], l = [], r = [];
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1), a = ang + bend * u * u;
      const x = root.x + Math.cos(a) * len * u, y = root.y + Math.sin(a) * len * u;
      const h = wid * Math.pow(Math.sin(Math.PI * Math.pow(u, .72)), .8), nx = -Math.sin(a), ny = Math.cos(a);
      const z = z0 + root.z + (wing ? .10 * x * x : 0) - .05 * u;
      mid.push(new V3(s * x, y, z)); l.push(new V3(s * (x + nx * h), y + ny * h, z)); r.push(new V3(s * (x - nx * h), y - ny * h, z));
    }
    if (lite) { add(mid, tint * .5, order, wing, 2.6); return; }
    add(mid, tint * .5, order, wing, 2.1); add(l, tint, order, wing, 2.7); add(r, tint, order, wing, 2.7);
  };
  const D = Math.PI / 180;
  for (const s of [-1, 1]) {
    const arm = new T.CatmullRomCurve3([new V3(.10, .12, 0), new V3(.40, .40, 0), new V3(.78, .60, 0), new V3(1.04, .60, 0)]);
    const F = lite ? 13 : 23;
    for (let i = 0; i < F; i++) {
      const t = i / (F - 1), root = arm.getPoint(t);
      const ang = (t < .5 ? lerp(-100, -74, t / .5) : lerp(-74, 58, Math.pow((t - .5) / .5, 1.12))) * D;
      const len = t < .5 ? lerp(.40, .60, t / .5) : lerp(.60, .92, Math.sin(Math.PI * .5 * Math.min(1, (t - .5) / .34))) - .16 * ramp(t, .86, 1);
      feather(root, ang, len, .034 + .010 * t, (t < .5 ? .10 : -.22) , 0, .18 + t * .62, 1, s, 0);
    }
    for (const [n, k, off, tint, z] of lite ? [[10, .42, .03, .4, .015]] : [[17, .50, .02, .25, .015], [20, .27, .05, 1, .03]]) {
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1) * .97, root = arm.getPoint(t).add(new V3(0, off, 0));
        const ang = (t < .5 ? lerp(-98, -72, t / .5) : lerp(-72, 50, Math.pow((t - .5) / .5, 1.12))) * D;
        feather(root, ang, k * (.62 + .45 * t), .028, .05, tint, .12 + t * .55, 1, s, z);
      }
    }
    const lead = []; for (let i = 0; i <= 26; i++) lead.push(arm.getPoint(i / 26).multiply(new V3(s, 1, 1)).add(new V3(0, .075, .04)));
    add(lead, 1, .10, 1, 3.2);
  }
  /* tail */
  for (let i = -4; i <= 4; i += lite ? 2 : 1) feather(new V3(i * .018, -.40, 0), (-90 + i * 7.5) * D, .60 - Math.abs(i) * .022, .040, 0, i % 2 ? .0 : .35, .05 + Math.abs(i) * .03, 0, 1, -.02);
  /* body: two flanks and the scales between them */
  const half = y => .165 * Math.sqrt(clamp01(1 - Math.pow((y + .06) / .42, 2))) + .012;
  for (const s of [-1, 1]) { const p = []; for (let i = 0; i <= 22; i++) { const y = lerp(.34, -.46, i / 22); p.push(new V3(s * half(y), y, .05)); } add(p, .15, .05, 0, 2.6); }
  for (let row = 0; row < (lite ? 0 : 11); row++) {
    const y = lerp(.24, -.36, row / 10), w = half(y), n = Math.max(2, Math.round(w / .042));
    for (let i = 0; i < n; i++) {
      const cx = lerp(-w, w, (i + .5 + (row % 2 ? .5 : 0)) / (n + (row % 2 ? 1 : 0)) ), p = [];
      for (let j = 0; j <= 7; j++) { const a = Math.PI + Math.PI * j / 7; p.push(new V3(cx + Math.cos(a) * .028, y + Math.sin(a) * .044, .09)); }
      add(p, row < 3 ? 1 : .1, .04 + row * .02, 0, 2.2);
    }
  }
  /* head, looking to its right: crown, beak, throat */
  const BIG = 1.28, curve = pts => new T.CatmullRomCurve3(pts.map(p => new V3(p[0] * BIG, .24 + (p[1] - .24) * BIG, .07))).getPoints(26);
  add(curve([[.10, .26], [.115, .40], [.085, .505], [.005, .545], [-.075, .515], [-.125, .468], [-.185, .435], [-.205, .385]]), .1, .02, 0, 3);
  add(curve([[-.205, .385], [-.165, .405], [-.115, .405], [-.085, .385], [-.075, .33], [-.10, .24]]), .1, .02, 0, 2.6);
  add(curve([[-.118, .462], [-.112, .432], [-.120, .405]]), 1, .02, 0, 2.4);
  add(curve([[-.10, .478], [-.055, .470], [-.02, .448]]), 1, .02, 0, 3);
  for (let i = 0; i < 6; i++) add(curve([[.07 - i * .026, .44 - i * .012], [.085 - i * .03, .36 - i * .014], [.09 - i * .036, .27 - i * .01]]), .6, .03, 0, 1.6);
  return out;
}

/* ==========================================================================
   5 · THE FIGURE
   ====================================================================== */
const SEAT = .425;

/* Low, round and four-legged: the one in the story. */
function stool() {
  const g = new T.Group();
  const m = new T.MeshStandardMaterial({ color: '#120d0b', roughness: .8 });
  const seat = new T.Mesh(new T.CylinderGeometry(.205, .19, .045, 40), m); seat.position.y = SEAT - .022; g.add(seat);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + i * Math.PI / 2, top = new V3(Math.cos(a) * .13, SEAT - .04, Math.sin(a) * .13), bot = new V3(Math.cos(a) * .215, 0, Math.sin(a) * .215);
    const leg = new T.Mesh(new T.CylinderGeometry(.018, .014, top.distanceTo(bot), 12), m);
    leg.position.copy(top).lerp(bot, .5);
    leg.quaternion.setFromUnitVectors(new V3(0, 1, 0), top.clone().sub(bot).normalize()); g.add(leg);
  }
  const ring = new T.Mesh(new T.TorusGeometry(.176, .010, 8, 44), m); ring.rotation.x = Math.PI / 2; ring.position.y = .17; g.add(ring);
  g.position.z = -.03;
  return { g, m };
}

/* Turn a bone about the model's own axes, on top of whatever the clip has it
   doing this frame. */
const _q = new T.Quaternion(), _q2 = new T.Quaternion(), _ax = new V3();
function nudge(bone, x, y, z) {
  bone.parent.getWorldQuaternion(_q2).invert();
  if (z) bone.quaternion.premultiply(_q.setFromAxisAngle(_ax.set(0, 0, 1).applyQuaternion(_q2), z));
  if (x) bone.quaternion.premultiply(_q.setFromAxisAngle(_ax.set(1, 0, 0).applyQuaternion(_q2), x));
  if (y) bone.quaternion.premultiply(_q.setFromAxisAngle(_ax.set(0, 1, 0).applyQuaternion(_q2), y));
}

/* He is lit by three things, all of them behind him: one either side and the
   shaft overhead. None of it is a real light in the scene, because what a
   silhouette needs is not shading, it is an edge exactly as wide as asked for.

     uTone  what he is where no light reaches: near-black, by the part
     uEdge  how much of the edge each part takes. Cloth more than leather
     uHat   the hat's own space, so hair does not grow through it            */
const PARTS = {
  Skin:            { tone: [.0060, .0048, .0056], edge: .62 },
  Body:            { tone: [.0070, .0052, .0056], edge: .80 },
  Outfit_Bottom:   { tone: [.0024, .0026, .0042], edge: .55 },
  Outfit_Footwear: { tone: [.0040, .0038, .0050], edge: .85 },
  Outfit_Top:      { tone: [.0042, .0050, .0092], edge: 1.0 },
  Hair:            { tone: [.0020, .0020, .0030], edge: .60 },
  Glasses:         { tone: [.0030, .0040, .0060], edge: 1.6 }
};

function buildMan(gltf, uni, shade) {
  const g = new T.Group(), bones = {}, shadow = [];
  gltf.scene.traverse(o => { if (o.isBone) bones[o.name.replace(/^mixamorig:?/, '').replace(/_\d+$/, '')] = o; });
  const skins = []; gltf.scene.traverse(o => { if (o.isMesh) skins.push(o); });
  for (const o of skins) {
    o.frustumCulled = false;
    const P = PARTS[o.material.name] || PARTS.Outfit_Top;
    const m = new T.MeshStandardMaterial({ color: '#000000', roughness: 1 });
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, uni, { uTone: { value: new T.Color(...P.tone) }, uEdge: { value: P.edge } });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uHat; varying vec3 vHat, vAt;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.)).xyz; vHat = (uHat * vec4(vAt, 1.)).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uRimL, uRimR, uTopL, uTone; uniform float uRim, uEdge, uWear; varying vec3 vHat, vAt;')
        .replace('#include <opaque_fragment>', `
          if (uWear > .5 && vHat.y > .012 && vHat.y < .5 && length(vHat.xz) < .22) discard;
          vec3 V = normalize(vViewPosition);
          float nv = clamp(dot(normal, V), 0., 1.), fr = pow(1. - nv, 2.4), thin = pow(1. - nv, 5.);
          float kl = smoothstep(-.25, .95, dot(normal, normalize(vec3(-.92, .30, -.25))));
          float kr = smoothstep(-.25, .95, dot(normal, normalize(vec3(.94, .16, -.30))));
          float kt = smoothstep(.15, 1., dot(normal, normalize(vec3(0., 1., -.10))));
          /* Between his knees nothing gets in. */
          float lap = mix(1., .05, uWear * (1. - smoothstep(.10, .19, abs(vAt.x))) * smoothstep(.34, .42, vAt.y) * (1. - smoothstep(.58, .66, vAt.y)));
          outgoingLight = uTone * (.55 + .45 * normal.y + .5 * uRim * .4)
            + uRimL * uEdge * uRim * lap * (kl * (fr * .62 + thin * 1.5) + kl * kl * .016)
            + uRimR * uEdge * uRim * lap * (kr * (fr * .46 + thin * 1.2) + kr * kr * .010)
            + uTopL * uEdge * uRim * lap * (kt * kt * (.030 + .62 * fr)) * mix(1., smoothstep(.20, .36, length(vHat.xz)), uWear);   // the brim's shade
          #include <opaque_fragment>`);
    };
    o.material = m;
    const s = shade(o.geometry, o); shadow.push(s);
  }
  g.add(gltf.scene);

  const mixer = new T.AnimationMixer(gltf.scene);
  mixer.clipAction(gltf.animations.find(a => a.name === 'sit')).play();
  mixer.setTime(0); g.updateMatrixWorld(true);
  return { g, bones, mixer, shadow };
}

/* ==========================================================================
   6 · THE HAT
   --------------------------------------------------------------------------
   The model has a face sculpted into it and no way to move it, so the vertex
   shader moves it: everything above the mouth hinges back like a hand puppet,
   the brow lifts, the tip swings behind the head, the brim flops.
   ====================================================================== */
const HAT_DEFORM = `
  uniform float uJaw, uBrow, uFlop, uSquash; uniform vec2 uTip;
  vec3 hat(vec3 p) {
    float up = smoothstep(.062, .098, p.y) * step(-.05, p.y);
    vec2 h = vec2(.068, -.125), q = vec2(p.y, p.z) - h; float a = -uJaw * up;
    q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q; p.y = q.x + h.x; p.z = q.y + h.y;
    float front = smoothstep(.02, .10, position.z);
    p.y += uBrow * .030 * exp(-pow((position.y - .185) / .030, 2.)) * front;
    float t = smoothstep(.13, .37, position.y); p.xz += uTip * t * t;
    float r = length(position.xz); p.y -= uFlop * smoothstep(.15, .29, r) * step(position.y, .03);
    p.y *= 1. - uSquash; p.xz *= 1. + uSquash * .55;
    return p;
  }`;

function buildHat(gltf, uni, rim) {
  const g = new T.Group();
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse(o => {
    if (!o.isMesh) return;
    /* Baked down to plain floats in the hat's own space: the shader above
       talks in its units, and the file stores its positions quantised under a
       node transform. */
    const src = o.geometry, geo = new T.BufferGeometry();
    for (const n of ['position', 'normal', 'uv']) {
      const a = src.attributes[n], f = new Float32Array(a.count * a.itemSize);
      for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) f[i * a.itemSize + k] = a.getComponent(i, k);
      geo.setAttribute(n, new T.BufferAttribute(f, a.itemSize));
    }
    geo.setIndex(src.index); geo.applyMatrix4(o.matrixWorld);
    const m = o.material; m.color.set('#ffffff'); m.roughness = .94; m.normalScale.set(1.25, 1.25);
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, uni, rim);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + HAT_DEFORM)
        .replace('#include <begin_vertex>', 'vec3 transformed = hat(position);');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uRimL, uRimR; uniform float uRim, uGlow;')
        .replace('#include <opaque_fragment>', `
          float fr = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.6);
          outgoingLight += fr * uRim * .42 * (uRimL * smoothstep(-.1, .9, -normal.x) + uRimR * smoothstep(-.1, .9, normal.x));
          outgoingLight *= 1.45;
          #ifdef USE_AOMAP
            outgoingLight *= mix(1., ambientOcclusion, .75);
          #endif
          /* The inside of it. The lights do not know there is felt in the way,
             so without this the back wall glows through the open mouth. */
          if (!gl_FrontFacing) outgoingLight = outgoingLight * .05 + uGlow * vec3(.55, .74, 1.);
          #include <opaque_fragment>`);
    };
    const mesh = new T.Mesh(geo, m); mesh.frustumCulled = false; g.add(mesh);
  });
  return g;
}

/* ==========================================================================
   7 · MOUNT
   ====================================================================== */
const FOV = 24, DIST = 9, PITCH = 12 * Math.PI / 180;
const HAT_SCALE = 1.40;
/* The corners of the master block's top face, from its file, 715 by 509. */
const TOP = [[0, 228.2], [397.6, 0], [714.2, 182.4], [318.2, 413.1]], FOOT = [[714.2, 182.4], [715, 275.7], [317.4, 508], [0, 321.5], [0, 228.2]];

export async function mount({ sec, stage, base, stations, light, wake }) {
  const canvas = document.createElement('canvas');
  canvas.className = 'lw-gl'; canvas.setAttribute('aria-hidden', 'true');
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0, 0); renderer.toneMapping = T.NoToneMapping;

  const loader = new T.GLTFLoader();
  const [manG, hatG] = await Promise.all([loader.loadAsync(base + 'models/wizard.glb'), loader.loadAsync(base + 'models/hat.glb')]);

  const scene = new T.Scene(), cam = new T.PerspectiveCamera(FOV, 1, .3, 40);
  cam.rotation.set(-PITCH, 0, 0); cam.updateMatrixWorld(true);
  const camUp = new V3(0, Math.cos(PITCH), -Math.sin(PITCH)), camBack = new V3(0, Math.sin(PITCH), Math.cos(PITCH));

  /* --- light. The hat and the stool take real ones; he takes his edges ------ */
  const rim = { uRimL: { value: new T.Color() }, uRimR: { value: new T.Color() }, uTopL: { value: new T.Color() }, uRim: { value: 1 } };
  const sky = new T.HemisphereLight('#8fa2d8', '#120f1c', .75); scene.add(sky);
  const back = new T.DirectionalLight('#ffffff', 2.4); back.position.set(-2.4, 2.6, -2.2); scene.add(back);
  const side = new T.DirectionalLight('#ffffff', 1.6); side.position.set(2.8, 1.6, -1.2); scene.add(side);
  const face = new T.DirectionalLight('#ffe2c4', 1.15); face.position.set(-1.4, 2.6, 3.0); scene.add(face);

  /* --- the sheet: a plane facing the camera through the foot of the stool, in
     page pixels at the world's own scale, y down. Everything that has to agree
     with the page is placed on it. --- */
  const sheet = new T.Group(); sheet.quaternion.copy(cam.quaternion); scene.add(sheet);
  const common = { uRes: { value: new T.Vector2(1, 1) }, uPx: { value: 1 }, uTime: { value: 0 } };
  const tops = { uTopA: { value: new T.Vector4() }, uTopB: { value: new T.Vector4() } };

  /* --- what lies on his block: his shadow, and the light he sits in ---
     All of it is marked solid, though it blends: three draws what is marked
     transparent after everything that is not, whatever its order says, and these
     have to be down before he is. --- */
  const flat = { ...tops, uM: { value: 1 }, uDark: { value: 0 } };
  const shade = (geo, skin) => {
    const m = new T.MeshBasicMaterial({ color: 0, transparent: false, side: T.DoubleSide, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, depthFunc: T.LessDepth });
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, flat, { uSheet: { value: sheet.matrixWorld } });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uM; uniform mat4 uSheet; varying vec2 vS;')
        .replace('#include <project_vertex>', `
          vec4 wp = modelMatrix * vec4(transformed, 1.);
          /* Laid on the block's own ground plane, 35 degrees up, not the
             camera's, and thrown toward the reader. */
          vS = vec2(wp.x + wp.y * .34, wp.z * .577 + wp.y * .60) * uM;
          vec4 mvPosition = viewMatrix * uSheet * vec4(vS, 0., 1.);
          gl_Position = projectionMatrix * mvPosition; gl_Position.z = 0.;`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uDark;' + FACE_CLIP.replace('varying vec2 vS;', 'varying vec2 vS;'))
        .replace('#include <opaque_fragment>', 'clipFace(); gl_FragColor = vec4(0., 0., 0., uDark * smoothstep(290., 40., length(vS)));');
    };
    let s;
    if (skin) { s = new T.SkinnedMesh(geo, m); s.bind(skin.skeleton, skin.bindMatrix); s.position.copy(skin.position); s.quaternion.copy(skin.quaternion); s.scale.copy(skin.scale); skin.parent.add(s); }
    else s = new T.Mesh(geo, m);
    s.frustumCulled = false; s.renderOrder = -7; return s;
  };

  /* --- him, his stool, the hat --- */
  const turn = new T.Group(); scene.add(turn);
  const st = stool(); turn.add(st.g);
  const wear = { uHat: { value: new T.Matrix4() }, uWear: { value: 0 } };
  const man = buildMan(manG, { ...rim, ...wear }, shade); turn.add(man.g);
  const hatU = { uJaw: { value: 0 }, uBrow: { value: 0 }, uFlop: { value: 0 }, uSquash: { value: 0 }, uGlow: { value: 0 }, uTip: { value: new T.Vector2() } };
  const hat = buildHat(hatG, hatU, rim); scene.add(hat);
  for (const o of [...hat.children]) { const s = shade(o.geometry); hat.add(s); man.shadow.push(s); }
  for (const o of [...st.g.children]) { const s = shade(o.geometry); s.position.copy(o.position); s.quaternion.copy(o.quaternion); st.g.add(s); man.shadow.push(s); }
  /* Where it sits, held against the head bone so it goes where the head goes. */
  const head = man.bones.Head, B = man.bones, posed = [B.Spine1, B.Spine2, B.Neck, B.Head, B.LeftShoulder, B.RightShoulder];
  man.g.updateMatrixWorld(true);
  const seatM = new T.Matrix4().compose(new V3(.012, 1.252, .052), new T.Quaternion().setFromEuler(new T.Euler(-.08, .03, .035)), new V3(1, 1, 1))
    .premultiply(head.matrixWorld.clone().invert());
  /* The hat's mouth as he sits facing us: where the thread's path ends. */
  const LIP = new V3(.004, .082, .150).multiplyScalar(HAT_SCALE).add(new V3(.012, 1.252, .052));

  /* --- behind him --- */
  const halo = new T.Mesh(new T.PlaneGeometry(14, 8.4), new T.ShaderMaterial({ vertexShader: BACK_VERT, fragmentShader: BACK_FRAG, ...GLOW,
    uniforms: { uCol: { value: new T.Color() }, uWarm: { value: new T.Color() }, uAmt: { value: 1 }, uBeam: { value: 0 }, uRays: { value: 0 }, uFlash: { value: 0 }, uTime: common.uTime } }));
  halo.quaternion.copy(cam.quaternion); halo.position.set(0, 1.12, -1.4); halo.renderOrder = -5; scene.add(halo);
  /* The block he sits on is in the page, under this canvas, and light added
     over it would wash its colour out. So its outline is cut from the halo:
     drawn into depth first, then depth is cleared for everything after. */
  halo.material.transparent = false;
  halo.onAfterRender = () => renderer.clearDepth();
  const plinth = (() => {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(18), 3)); g.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5]);
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ colorWrite: false, side: T.DoubleSide })); m.frustumCulled = false; m.renderOrder = -6; sheet.add(m); return m;
  })();
  /* The house lights are down: his block is dark but for the pool he sits in. */
  const dim = new T.Mesh(plinth.geometry, new T.ShaderMaterial({ vertexShader: POOL_VERT, fragmentShader: DIM_FRAG, uniforms: { ...tops, uAmt: { value: 0 }, uR: { value: 1 } }, side: T.DoubleSide,
    transparent: false, depthWrite: false, depthTest: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor }));
  dim.frustumCulled = false; dim.renderOrder = -9; sheet.add(dim);
  const pool = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ vertexShader: POOL_VERT, fragmentShader: POOL_FRAG, uniforms: { ...tops, uCol: { value: new T.Color() }, uAmt: { value: 0 }, uR: { value: 1 } }, side: T.DoubleSide, ...GLOW, transparent: false }));
  pool.frustumCulled = false; pool.renderOrder = -8; sheet.add(pool);

  /* --- the eagle at his back, and the smaller one that leads --- */
  function bird(lite, motes, fog) {
    const strands = buildEagle(lite), rnd = seeded(3), g = new T.Group();
    const u = { ...common, uPx: { value: 1 }, uForm: { value: 0 }, uFlap: { value: 0 }, uLag: { value: 0 }, uFade: { value: 1 }, uSoar: { value: 0 }, uGhost: { value: 0 }, uMist: { value: 1 }, uSrc: { value: new V3() } };
    const lines = new T.Mesh(ribbons(strands), new T.ShaderMaterial({ vertexShader: EAGLE_VERT, fragmentShader: EAGLE_FRAG, uniforms: u, side: T.DoubleSide, ...GLOW }));
    lines.renderOrder = -2; g.add(lines);
    const pu = { ...u, uPx: { value: 1 } };
    for (const [n, vs, fs, ord] of [[motes, DUST_VERT, DUST_FRAG, -2], [fog, MIST_VERT, MIST_FRAG, -3]]) {
      const P = new Float32Array(n * 3), M = new Float32Array(n * 4), U = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const s = strands[(rnd() * strands.length) | 0], j = (rnd() * s.pts.length) | 0, p = s.pts[j];
        P.set([p.x, p.y, p.z], i * 3); M.set([rnd(), s.meta[1], rnd() < .3 ? 1 : 0, s.meta[3]], i * 4); U[i] = j / (s.pts.length - 1);
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(P, 3)); geo.setAttribute('aMeta', new T.BufferAttribute(M, 4)); geo.setAttribute('aU', new T.BufferAttribute(U, 1));
      const m = new T.Points(geo, new T.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: pu, ...GLOW })); m.renderOrder = ord; g.add(m);
    }
    g.children.forEach(c => { c.frustumCulled = false; }); g.visible = false; scene.add(g);
    return { g, u, pu };
  }
  const crest = bird(false, light ? 800 : 2000, light ? 120 : 220), guide = bird(true, light ? 220 : 420, light ? 90 : 170);
  guide.g.children.forEach(c => { c.renderOrder = 3; });

  /* --- the wing across the window --- */
  const wing = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ vertexShader: WING_VERT, fragmentShader: WING_FRAG, uniforms: { uW: { value: 0 }, uTime: common.uTime, uAsp: { value: 1.6 } },
    transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor }));
  wing.frustumCulled = false; wing.renderOrder = 20; wing.visible = false; scene.add(wing);

  /* --- sparks: head of the thread, three knots, the hat's mouth, the eagle --- */
  const SP = 6, spG = new T.BufferGeometry();
  const spP = new Float32Array(SP * 3), spS = new Float32Array(SP), spC = new Float32Array(SP * 3);
  spG.setAttribute('position', new T.BufferAttribute(spP, 3)); spG.setAttribute('aSize', new T.BufferAttribute(spS, 1)); spG.setAttribute('aCol', new T.BufferAttribute(spC, 3));
  const sparks = new T.Points(spG, new T.ShaderMaterial({ vertexShader: SPARK_VERT, fragmentShader: SPARK_FRAG, uniforms: { uPx: { value: 1 } }, ...GLOW }));
  sparks.frustumCulled = false; sparks.renderOrder = 4; sheet.add(sparks);
  const spark = (i, p, size, r, g, b) => { spP[i * 3] = p.x; spP[i * 3 + 1] = p.y; spP[i * 3 + 2] = p.z; spS[i] = size; spC[i * 3] = r; spC[i * 3 + 1] = g; spC[i * 3 + 2] = b; };

  /* --- the three figures ---
     They are pictures in the page, under this canvas. Each is drawn here twice:
     once into depth and not into colour, an invisible cut-out exactly over the
     visible one, so the thread can go behind it; and once as light, for the
     moment before it is there. */
  const cut = new Map(), texL = new T.TextureLoader();
  for (const S of stations) {
    const h = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ alphaTest: .55, colorWrite: false, side: T.DoubleSide }));
    const g = new T.Mesh(h.geometry, new T.ShaderMaterial({ vertexShader: GHOST_VERT, fragmentShader: GHOST_FRAG, uniforms: { map: { value: null }, uRev: { value: 0 }, uAmt: { value: 0 }, uTime: common.uTime, uTexel: { value: new T.Vector2() } }, side: T.DoubleSide, ...GLOW, depthTest: false }));
    h.renderOrder = -4; g.renderOrder = 1; h.visible = g.visible = false; h.frustumCulled = g.frustumCulled = false; sheet.add(h, g);
    const c = { h, g, ok: false }; cut.set(S.id, c);
    texL.load(S.src, t => { h.material.map = t; h.material.needsUpdate = true; g.material.uniforms.map.value = t; g.material.uniforms.uTexel.value.set(1 / t.image.width, 1 / t.image.height); c.ok = true; });
  }

  /* ------------------------------------------------------------------------
     THE THREAD
     Two lengths of it. The first runs from the clock to the hat's mouth. The
     second comes back out with the eagle and goes on to the end. Both are laid
     once, in sheet units from the foot of his stool, and only rebuilt when the
     layout changes. The world slides past; a path does not move within it.
     --------------------------------------------------------------------- */
  function strand(width, long, hot) {
    const u = { ...common, uHead: { value: 0 }, uTail: { value: 0 }, uFade: { value: 1 }, uLong: { value: long }, uHot: { value: new T.Color(...hot) }, uEnd: { value: new V3() }, uPin: { value: new T.Vector2(.955, 1) } };
    const m = new T.Mesh(new T.BufferGeometry(), new T.ShaderMaterial({ vertexShader: THREAD_VERT, fragmentShader: THREAD_FRAG, uniforms: u, side: T.DoubleSide, ...GLOW }));
    m.frustumCulled = false; m.renderOrder = 2; m.visible = false; sheet.add(m);
    const o = { m, u, sp: [], n: 1, total: 1, at: null };
    o.lay = (pts, n) => {
      const c = new T.CatmullRomCurve3(pts, false, 'centripetal'); c.arcLengthDivisions = 2400;
      const L = c.getLengths(); o.total = L[L.length - 1]; o.n = n; o.sp = [];
      const uu = []; for (let i = 0; i <= n; i++) { o.sp.push(c.getPointAt(i / n)); uu.push(i / n); }
      m.geometry.dispose(); m.geometry = ribbons([{ pts: o.sp, u: uu, w: width, meta: [0, 0, 0, 0] }]);
      o.at = i => L[Math.round(i / (pts.length - 1) * (L.length - 1))] / o.total;
    };
    const _v = new V3();
    o.on = (x, t, bare) => {
      const f = clamp01(x) * o.n, i = Math.min(o.n - 1, f | 0);
      _v.copy(o.sp[i]).lerp(o.sp[i + 1], f - i); if (bare) return _v;
      const held = ss(x, u.uPin.value.x, u.uPin.value.y), X = _v.x;
      _v.y += Math.sin(X * .011 + t * 1.1) * 5 * (1 - held); _v.x += Math.cos(_v.y * .013 - t * .9) * 4 * (1 - held);
      return _v.addScaledVector(u.uEnd.value, held);
    };
    return o;
  }
  const inn = strand(7, .62, [1, .62, .30]), outT = strand(7, .34, [.70, .88, 1]);
  let key = '', coil = [0, 1], mark = {};

  function lay(s, M) {
    const k = [s.spacing, s.phone, s.clock.x | 0, s.clock.y | 0, s.off.x | 0, s.off.y | 0, M | 0].join();
    if (k === key) return; key = k;
    const P = (x, y, z) => new V3(x, y, z);

    /* In. It starts lying on the clock, at five, runs up onto his block, and
       goes nearly three times round him from the boots to the collar, the way it
       was already going. */
    const cx = s.clock.x, cy = s.clock.y;
    let pts = [P(cx, cy, 0), P(cx + 6, cy - 50, 10), P(lerp(cx, -.92 * M, .62) + 8, lerp(cy, .24 * M, .66), 60), P(-.86 * M, .20 * M, .20 * M)];
    const c0 = pts.length, N = 44;
    for (let i = 0; i <= N; i++) {
      const u = i / N, a = .7 - u * 2.81 * Math.PI * 2, r = lerp(.60, .40, u) * M;
      pts.push(P(Math.cos(a + Math.PI / 2) * r, -(.06 + 1.02 * u) * M + Math.sin(a + Math.PI / 2) * r * .22, Math.sin(a + Math.PI / 2) * r + .16 * M * (1 - u)));
    }
    const c1 = pts.length - 1;
    const lip = P(LIP.x * M, -(LIP.y * Math.cos(PITCH) - LIP.z * Math.sin(PITCH)) * M, (LIP.y * Math.sin(PITCH) + LIP.z * Math.cos(PITCH)) * M);
    inn.lip = lip;
    pts.push(P(-.52 * M, lip.y + .16 * M, .34 * M), P(-.24 * M, lip.y + .06 * M, lip.z + .22 * M), lip);
    inn.lay(pts, s.phone ? 600 : 900); coil = [inn.at(c0), inn.at(c1)];

    /* On. From over the reader's shoulder, and small by the time it matters.
       The stops are closer together on a phone, so it swings out less between
       them; at the desktop's reach it would have to double back. */
    const wide = s.phone ? .55 : 1; pts = []; mark = {};
    stations.forEach((S, i) => {
      const x = (S.t - s.sortT) * s.spacing * s.AX + s.off.x + S.dx, y = (S.t - s.sortT) * s.spacing * s.AY + s.off.y;
      const H = S.h, R = S.r, turns = 1.62, n = 26;
      if (!i) pts.push(P(x - (s.phone ? 150 : 700), y + (s.phone ? 260 : 330), 1900), P(x - (s.phone ? 230 : 640), y + 150, 900), P(x - R * lerp(1.1, 1.9, (wide - .55) / .45), y + 70, 200));
      else pts.push(P(x - R * lerp(1.0, 2.1, (wide - .55) / .45), y + 60, -10));
      const a0 = pts.length;
      for (let k = 0; k <= n; k++) {
        const u = k / n, a = -2.5 + u * turns * Math.PI * 2, r = R * (1 - .18 * u);
        pts.push(P(x + Math.cos(a + Math.PI / 2) * r, y - 20 - H * u + Math.sin(a + Math.PI / 2) * r * .26, Math.sin(a + Math.PI / 2) * 120));
      }
      pts.push(P(x + R * 1.04, y - H - 36, 60));
      mark[S.id] = [a0, pts.length - 1];
      if (stations[i + 1]) pts.push(P(x + R * 2.6 * wide, y - H - 60, 20));
      else pts.push(P(x + R * 2.4, y - H - 190, -60), P(x + R * 5.5, y - H - 520, -500), P(x + R * 10, y - H - 900, -1200));
    });
    outT.lay(pts, s.phone ? 900 : 1500);
    for (const id in mark) mark[id] = mark[id].map(outT.at);
  }

  /* Scroll to thread, as keys of [progress, how far along]. */
  const keyed = (K, p) => {
    if (p <= K[0][0]) return K[0][1];
    for (let i = 1; i < K.length; i++) if (p <= K[i][0]) return lerp(K[i - 1][1], K[i][1], smooth(ramp(p, K[i - 1][0], K[i][0])));
    return K[K.length - 1][1];
  };
  const headIn = s => { const at = k => lerp(s.sortP[0], s.sortP[1], k); return keyed([[s.clockP, 0], [s.sortP[0] - .004, coil[0]], [at(.15), lerp(coil[0], coil[1], .34)], [at(Q.weigh[0] - .01), coil[1]], [at(Q.eat[0] - .005), 1]], s.p); };
  function headOut(s) {
    const K = [[lerp(s.sortP[1], stations[0].p[0], W.back), 0]];
    stations.forEach((S, i) => {
      const [a, b] = mark[S.id], [p0, p1] = S.p;
      K.push([p0 - (i ? .012 : .002), a], [p0 + .014, lerp(a, b, .62)], [lerp(p0, p1, .66), b], [p1 - .002, b + .001]);
    });
    K.push([s.endP, 1]); return keyed(K, s.p);
  }

  /* ------------------------------------------------------------------------
     STATE
     --------------------------------------------------------------------- */
  let dpr = 1, VW = 0, VH = 0, last = 0, M = 1, U = 1;
  const cur = { q: 0, head: 0, out: 0, light: [...HOUSE.none.light], warm: [...HOUSE.none.warm], blk: { top: [...HOUSE.none.top], left: [...HOUSE.none.left], right: [...HOUSE.none.right] },
    cast: 0, jaw: 0, brow: 0, tipX: 0, tipVX: 0, tipZ: 0, tipVZ: 0, yaw: Math.PI, lean: 0, land: 0, clip: 0, hov: 0, beat: 0, away: false };
  let talkT = -10, talkFor = 0, shoutT = -1, lastHouse = 'none', verdict = 0;
  let mx = 0, my = 0;
  addEventListener('pointermove', e => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  const prevYaw = { v: Math.PI, y: 0 };
  const hoverP = new V3(), hoverQ = new T.Quaternion(), landP = new V3(), landQ = new T.Quaternion(), _m = new T.Matrix4(), _s = new V3(), _e = new T.Euler(), _p = new V3();
  const mouth = new V3(), out = { hat: { x: 0, y: 0, r: 0 }, knots: [], reveal: {}, tint: null, front: false };

  function size() {
    VW = innerWidth; VH = innerHeight;
    dpr = Math.min(devicePixelRatio || 1, light ? 1.6 : 1.75);
    renderer.setPixelRatio(dpr); renderer.setSize(VW, VH, false);
    common.uRes.value.set(VW, VH); wing.material.uniforms.uAsp.value = VW / VH;
  }
  size();

  const toScreen = v => { _p.copy(v).project(cam); return { x: (_p.x + 1) / 2 * VW, y: (1 - _p.y) / 2 * VH }; };
  const toSheet = v => sheet.worldToLocal(v.clone());

  /* Everything is drawn once, off the page, before any of it is needed. The
     eagle is six hundred strands and the wing is a page of shader, and the
     frames they would otherwise be compiled on are the ones that matter. */
  const all = [crest.g, guide.g, wing, inn.m, outT.m];
  all.forEach(o => { o.visible = true; });
  await renderer.compileAsync(scene, cam);
  renderer.render(scene, cam); renderer.clear();
  all.forEach(o => { o.visible = false; });
  stage.querySelector('.lw-world').after(canvas);

  /* ------------------------------------------------------------------------
     FRAME
     s: { now, still, phone, ws, spacing, AX, AY, p, q, near, w, ax, ay, ppm, k,
          sortT, sortP, clockP, endP, clock, off, figures }
     ppm: page pixels to a metre at the stool. k: his block's scale.
     --------------------------------------------------------------------- */
  function frame(s) {
    const t = s.still ? 4 : s.now / 1000, dt = s.still ? 1 : Math.min(.05, Math.max(.001, t - last)); last = t;

    /* --- the camera: slid sideways, never turned, until the foot of the stool
       is on its spot on the block. So it travels with the page's own camera,
       and near things pass faster than far ones without being told to. --- */
    M = s.ppm / s.ws; U = 1 / M;
    cam.aspect = VW / VH; cam.zoom = s.ppm / (VH / (2 * Math.tan(FOV * Math.PI / 360) * DIST)); cam.updateProjectionMatrix();
    cam.position.copy(camBack).multiplyScalar(DIST).addScaledVector(camUp, (s.ay - VH / 2) / s.ppm); cam.position.x = (VW / 2 - s.ax) / s.ppm;
    cam.updateMatrixWorld(true);
    sheet.scale.set(U, -U, U); sheet.updateMatrixWorld(true);
    lay(s, M);
    const px = Math.max(.62, s.ws), hero = s.ppm / 270;
    common.uTime.value = t; common.uPx.value = Math.max(.8, s.ws * 1.3);
    sparks.material.uniforms.uPx.value = dpr * px;

    /* --- progress --- */
    cur.q = follow(cur.q, s.q, 9, dt);
    const q = cur.q, here = s.near > -.50 && s.w < W.swap;
    turn.visible = hat.visible = halo.visible = plinth.visible = dim.visible = pool.visible = here;

    /* The verdict plays on its own clock once the scroll has reached it: a
       shout that waits for the scrollbar is not a shout. Scrolling back past
       it takes it back, quickly. */
    const said = s.q >= Q.shout || s.w > 0;
    if (said && shoutT < 0) shoutT = t;
    if (!said) shoutT = -1;
    verdict = s.still ? (said ? 1 : 0) : said ? Math.min(1, verdict + dt / 1.6) : Math.max(0, verdict - dt / .5);
    const since = shoutT < 0 ? 99 : s.still ? 5 : t - shoutT;

    const house = houseAt(said ? 1 : s.near < -.35 ? 0 : s.q);
    if (house !== lastHouse) { lastHouse = house; talkT = t; talkFor = house === 'ravenclaw' ? .9 : house === 'none' ? 1.2 : 1.5; }

    /* The blocks behind the wing are the next world's, and that one is green. */
    const away = s.w >= W.swap, G = HOUSE[house], F = away ? HOUSE.none : G, rate = house === 'ravenclaw' ? 7 : 4.5;
    for (let i = 0; i < 3; i++) {
      cur.light[i] = follow(cur.light[i], G.light[i], rate, dt); cur.warm[i] = follow(cur.warm[i], G.warm[i], rate, dt);
      for (const f of ['top', 'left', 'right']) cur.blk[f][i] = away !== cur.away ? F[f][i] : follow(cur.blk[f][i], F[f][i], rate, dt);
    }
    cur.away = away;
    cur.cast = follow(cur.cast, house === 'none' ? 0 : 1, 5, dt);

    /* --- the thread, in --- */
    const hTo = headIn(s);
    cur.head = Math.abs(hTo - cur.head) > .6 ? hTo : follow(cur.head, hTo, 7, dt);
    const pull = ramp(q, Q.eat[0], Q.eat[1]), slurp = pull > 0 && pull < 1 ? 1 : 0;
    inn.u.uHead.value = cur.head; inn.u.uTail.value = lerp(cur.head > .97 ? .38 : -1, 1, pull);
    inn.m.visible = cur.head > .0005 && pull < 1 && !said && s.near > -1.6;

    if (here) actors(s, q, t, dt, since, pull, slurp, said); else crest.g.visible = false;

    /* --- sparks --- */
    const alive = inn.m.visible ? 1 : 0, hp = inn.on(cur.head, t);
    spark(0, hp, 120 * alive * (1 - pull), 1, .74, .48);
    const glow = here ? Math.max(hatU.uJaw.value * .5 * slurp, Math.exp(-Math.pow((since - .28) * 3.2, 2)) * 1.6, .9 * Math.sin(Math.PI * ramp(q, Q.wings[0] - .02, Q.wings[1] - .03)) * (said ? 1 : 0)) : 0;
    if (here) spark(4, toSheet(mouth), 420 * hero / px * s.ws * Math.min(1, glow), .34 * glow, .50 * glow, .85 * glow); else spS[4] = 0;
    hatU.uGlow.value = glow * .9;

    fly(s, t, dt);
    spG.attributes.position.needsUpdate = spG.attributes.aSize.needsUpdate = spG.attributes.aCol.needsUpdate = true;

    /* --- the wing across the window --- */
    const sweep = ramp(s.w, W.sweep[0], W.sweep[1]);
    wing.visible = sweep > 0 && sweep < 1; wing.material.uniforms.uW.value = smooth(sweep) * .35 + sweep * .65;
    /* While it is crossing it is over everything, the words included. */
    out.front = wing.visible;

    const any = here || inn.m.visible || outT.m.visible || guide.g.visible || wing.visible;
    if (any) renderer.render(scene, cam); else if (cur.any) renderer.clear();
    cur.any = any;
    out.tint = tint(s.near);
    words(s, house, here, t, said);
    return out;
  }

  function actors(s, q, t, dt, since, pull, slurp, said) {
    const idle = s.still ? 0 : 1, boom = said ? Math.exp(-since * 2.6) : 0;      // the kick, gone in a second
    const open = ss(q, Q.wings[0], Q.wings[1]);

    /* --- his block, in the sheet's units --- */
    const c = TOP.map(([x, y]) => [(x - s.at.x) * s.k, (y - s.at.y) * s.k]);
    tops.uTopA.value.set(...c[0], ...c[1]); tops.uTopB.value.set(...c[2], ...c[3]);
    if (cur.k !== s.k) {
      cur.k = s.k; const a = plinth.geometry.attributes.position;
      [TOP[0], TOP[1], ...FOOT.slice(0, 4)].forEach(([x, y], i) => a.setXYZ(i, ((x - 357) * .995 + 357 - s.at.x) * s.k, ((y - 254) * .994 + 254 - s.at.y) * s.k, 0)); a.needsUpdate = true;
      const R = 1.15 * M; pool.geometry.dispose(); pool.geometry = new T.PlaneGeometry(R * 3, R * 2.2); pool.material.uniforms.uR.value = dim.material.uniforms.uR.value = R;
    }
    flat.uM.value = M;

    /* --- he turns to face us --- */
    const arrive = ss(s.near, -.62, 0) * .45 + ss(q, 0, Q.gryffindor[0]) * .55;
    const yaw = lerp(Math.PI * 1.04, -.10, arrive);
    cur.yaw = s.still ? yaw : follow(cur.yaw, yaw, 6, dt);
    turn.rotation.y = cur.yaw;

    const landTo = ss(q, Q.drop[0], Q.drop[1]); cur.land = landTo;
    const weight = ss(landTo, .82, 1);

    /* --- him. The clip is a man waiting: he looks about, shifts, looks down.
       It runs while the hat is making its mind up. Once it has, he sits up,
       looks ahead and holds it. --- */
    if (s.still) cur.clip = 0;
    else if (said || q < .10) cur.clip = cur.clip < .02 ? 0 : Math.min(7, cur.clip + dt * 3.2);
    else cur.clip += dt * .72;
    if (cur.clip >= 6.99) cur.clip = 0;
    /* The mixer only writes a bone whose value has changed, so on a held frame
       last frame's nudges would still be there to be nudged again. */
    for (const b of posed) b.quaternion.copy(b.userData.held || b.quaternion);
    man.mixer.setTime(cur.clip);
    for (const b of posed) b.userData.held = (b.userData.held || new T.Quaternion()).copy(b.quaternion);
    turn.updateMatrixWorld(true);
    const br = Math.sin(t * 1.5) * idle, up = said ? ss(since, .35, 1.4) : 0;
    const dip = weight * (.05 + .16 * Math.exp(-Math.pow((q - Q.drop[1] - .002) * 60, 2)));
    const lookX = mx * .10 * weight * idle;
    nudge(B.Spine1, br * .010 - boom * .10 - up * .05, 0, 0); nudge(B.Spine2, br * .012 + dip * .25 - up * .06, 0, 0);
    B.Spine2.updateWorldMatrix(true, true);
    nudge(B.Neck, dip * .5 - up * .03, lookX, 0); nudge(B.Head, dip * .6 - up * .05, lookX, cur.lean * .5);
    const shrug = weight * .02 + boom * .16;
    nudge(B.LeftShoulder, 0, 0, shrug); nudge(B.RightShoulder, 0, 0, -shrug);
    turn.updateMatrixWorld(true);

    /* --- the hat: hanging, then his --- */
    const h = 1 - landTo, bob = Math.sin(t * 1.25) * .025 * idle;
    hoverP.set(Math.sin(t * .8) * .02 * idle, 1.29 + .42 * h + .55 * (1 - ss(s.near, -.7, -.05)) + bob * h, .04);
    hoverQ.setFromEuler(_e.set(-.06 + my * .10 * idle, mx * .30 * idle + Math.sin(t * .6) * .10 * idle, Math.sin(t * .9) * .05 * idle));
    _m.multiplyMatrices(head.matrixWorld, seatM).decompose(landP, landQ, _s);
    const k = ss(landTo, .25, 1);
    hat.position.copy(hoverP).lerp(landP, k);
    /* Before it lands it faces the reader, whichever way he is facing. */
    hat.quaternion.copy(hoverQ).slerp(landQ, ss(landTo, .15, .9));

    /* --- its opinions --- */
    const H = lastHouse, lean = H === 'gryffindor' ? .11 : H === 'hufflepuff' ? -.10 : H === 'slytherin' ? .06 : 0;
    cur.lean = follow(cur.lean, lean * weight, 4, dt);
    hat.rotateZ(cur.lean * .55); hat.rotateY((mx * .12 + Math.sin(t * .5) * .04) * weight * idle);
    hat.rotateZ(Math.sin(t * 31) * slurp * .012 * idle);

    const talk = t - talkT, talking = talk > 0 && talk < talkFor && weight > .5 && !said ? 1 : 0;
    const flap = Math.abs(Math.sin(t * 10.5)) * (.55 + .45 * Math.sin(t * 4.3 + 1)) * Math.min(1, (talkFor - talk) * 5);
    let jaw = talking * flap * .34 + slurp * (.17 + .05 * Math.sin(t * 17));
    if (said) jaw = Math.max(since < 1.5 ? .62 * ss(since, 0, .12) * (1 - ss(since, .95, 1.45)) : 0, .05, .34 * Math.sin(Math.PI * open));
    cur.jaw = s.still ? jaw : follow(cur.jaw, jaw, 26, dt);
    hatU.uJaw.value = cur.jaw;
    const brow = said ? 1 : H === 'slytherin' ? -.9 : talking ? .7 : H === 'none' && q > .6 ? -.8 : .1 + .3 * Math.sin(t * .9);
    cur.brow = follow(cur.brow, brow, 7, dt); hatU.uBrow.value = cur.brow;

    /* A gulp for each mouthful, a squash when it lands, a stretch when it shouts. */
    let gulp = 0; for (const g of BITE) gulp += Math.exp(-Math.pow((pull - g) * 16, 2));
    const thud = Math.exp(-Math.pow((q - Q.drop[1] - .003) * 48, 2)) * weight;
    hatU.uSquash.value = .13 * thud + .07 * gulp - .13 * boom * ss(since, 0, .1);
    hatU.uFlop.value = .018 * thud + .03 * boom + .006 * Math.sin(t * 1.7) * idle + cur.jaw * .03;

    /* The tip is a spring on the end of all that. */
    const yawV = (cur.yaw - prevYaw.v) / dt, yV = (hat.position.y - prevYaw.y) / dt; prevYaw.v = cur.yaw; prevYaw.y = hat.position.y;
    const fx = -yawV * .035 * weight - cur.lean * .32, fz = -yV * .05 - boom * .16 + cur.jaw * -.05;
    cur.tipVX += ((fx - cur.tipX) * 70 - cur.tipVX * 5.5) * dt; cur.tipX += cur.tipVX * dt;
    cur.tipVZ += ((fz - cur.tipZ) * 70 - cur.tipVZ * 5.5) * dt; cur.tipZ += cur.tipVZ * dt;
    if (s.still) cur.tipX = cur.tipZ = 0;
    hatU.uTip.value.set(clamp(cur.tipX, .10), clamp(cur.tipZ, .10));
    hat.scale.setScalar(HAT_SCALE * (1 + boom * .08));
    hat.updateMatrixWorld(true);
    wear.uHat.value.copy(hat.matrixWorld).invert(); wear.uWear.value = landTo > .6 ? 1 : 0;
    mouth.set(.004, .082, .150).applyMatrix4(hat.matrixWorld);

    /* The thread's last inch goes to wherever the mouth is now. */
    const ml = toSheet(mouth); inn.u.uEnd.value.set(ml.x - inn.lip.x, ml.y - inn.lip.y, ml.z - inn.lip.z);

    /* --- light. Down to almost nothing while the hat eats, so that there is
       somewhere for the answer to come up from. --- */
    const L = cur.light, Wm = cur.warm, inL = ss(s.near, -.50, -.10), cast = cur.cast;
    const hush = 1 - .62 * ss(q, Q.weigh[0], Q.weigh[0] + .05) * (said ? 1 - ss(since, 0, .10) : 1);
    const lum = inL * hush, tl = (a, b) => lerp(a, 1, b);
    rim.uRimL.value.setRGB(L[0], L[1], L[2]); rim.uRimR.value.setRGB(Wm[0], Wm[1], Wm[2]); rim.uTopL.value.setRGB(tl(L[0], .35), tl(L[1], .35), tl(L[2], .35));
    rim.uRim.value = (1.15 + .35 * cast + boom * 2.2 + .5 * open) * lum;
    back.color.setRGB(L[0], L[1], L[2]); back.intensity = (3.4 + 2.0 * cast + 7 * boom) * lum;
    side.color.setRGB(Wm[0], Wm[1], Wm[2]); side.intensity = (2.4 + 1.0 * cast) * lum;
    face.color.setRGB(lerp(1, L[0], cast * .35), lerp(.90, L[1], cast * .35), lerp(.80, L[2], cast * .35));
    face.intensity = (1.7 + .4 * cast) * lum; sky.intensity = (.7 + .3 * cast) * lum;
    const hu = halo.material.uniforms;
    hu.uCol.value.setRGB(L[0], L[1], L[2]); hu.uWarm.value.setRGB(Wm[0], Wm[1], Wm[2]);
    hu.uAmt.value = (.92 + .16 * cast) * lum; hu.uBeam.value = (1.25 + .15 * cast - .7 * open) * lum;
    hu.uRays.value = said ? ss(since, .10, 1.1) * (.85 - .5 * open) : 0; hu.uFlash.value = boom * ss(since, 0, .07) * 1.1;
    pool.material.uniforms.uCol.value.setRGB(tl(L[0], .3), tl(L[1], .3), tl(L[2], .3)); pool.material.uniforms.uAmt.value = (.42 + .35 * cast + boom + .3 * open) * lum;
    dim.material.uniforms.uAmt.value = inL * (1 - .30 * cast) * (said ? 1 - .25 * ss(since, 0, .6) : 1);
    flat.uDark.value = .70 * inL;

    /* --- the wings --- */
    crest.g.visible = said && open > .001;
    if (crest.g.visible) {
      const lift = ss(s.w, W.lift[0], W.lift[1]), form = s.still ? open : clamp01(open * 1.02), wide = s.phone ? .66 : 1;
      const beat = 1.7 + lift * 3, ph = t * beat, amp = (.34 + .7 * (1 - ss(form, .55, 1))) * (1 - lift) + lift * 1.3;
      const cu = crest.u;
      cu.uForm.value = form; cu.uFlap.value = Math.sin(ph) * amp * idle - .42 * (1 - lift); cu.uLag.value = Math.sin(ph - 1.15) * amp * idle; cu.uGhost.value = ss(s.w, 0, .25);
      cu.uPx.value = Math.max(.8, s.ws * 1.3) * (1 + lift * 1.6); crest.pu.uPx.value = dpr * px(s) * (1 + lift * 2); crest.pu.uMist.value = s.ppm / 280;
      /* Up off his shoulders, over his head, and over ours. */
      const rise = ss(lift, 0, .62), near = Math.pow(ramp(lift, .42, 1), 2);
      crest.g.position.set(mx * -.04 * idle + near * .3, 1.06 + Math.sin(ph + 1.4) * .02 * idle + rise * 1.05 + near * .7, -.46 + near * 6);
      crest.g.rotation.set(-.04 + near * .7, .02 + mx * .05 * idle, -lift * .16);
      crest.g.scale.setScalar(1.06 * wide * (1 + .1 * lift));
      cu.uFade.value = (1 - ss(s.w, .26, W.lift[1])) * (.92 + .08 * lift);
      crest.g.updateMatrixWorld(true);
      cu.uSrc.value.copy(mouth); crest.g.worldToLocal(cu.uSrc.value);
    }

    /* --- where the words go --- */
    const top = toScreen(_s.copy(mouth));
    out.hat.x = top.x; out.hat.y = top.y; out.hat.r = .36 * s.ppm;
  }
  const px = s => Math.max(.62, s.ws);

  /* ------------------------------------------------------------------------
     THE PATRONUS
     One bird, at the head of the thread, from the wing to the way out. Where it
     is comes from the scroll; how it holds itself comes from how fast that is
     going. Moving, it lies along the path and beats. Stopped, it hangs upright
     over the figure it has just drawn, facing the words.
     --------------------------------------------------------------------- */
  const X = new V3(), Y = new V3(), Z = new V3(), Pw = new V3(), flyQ = new T.Quaternion(), hangQ = new T.Quaternion();
  function fly(s, t, dt) {
    const idle = s.still ? 0 : 1, to = headOut(s), was = cur.out;
    cur.out = s.still || Math.abs(to - cur.out) > .5 ? to : follow(cur.out, to, 6.5, dt);
    const h = cur.out, gone = ss(h, .93, .995), on = s.w > W.back - .04 && gone < 1;
    guide.g.visible = outT.m.visible = on;
    out.knots.length = 0;

    /* What it has uncovered so far. */
    for (const S of stations) {
      const [a, b] = mark[S.id], c = cut.get(S.id), f = s.figures.find(f => f.id === S.id);
      const rev = on || h > b ? clamp01((h - a) / ((b - a) * .60)) : h >= a ? 1 : 0; out.reveal[S.id] = rev;
      const show = c.ok && f.on; c.h.visible = show && rev > .5; c.g.visible = false;
      if (!show) continue;
      for (const m of [c.h, c.g]) { m.position.set((f.x + f.w / 2 - s.ax) / s.ws, (f.y + f.h / 2 - s.ay) / s.ws, 0); m.scale.set(f.w / s.ws, -f.h / s.ws, 1); }
      const gu = c.g.material.uniforms; gu.uRev.value = rev; gu.uAmt.value = ss(h, a - .06, a - .005) * (1 - ss(rev, .90, 1)); c.g.visible = gu.uAmt.value > .002;
    }
    spS[1] = spS[2] = spS[3] = spS[5] = 0;
    if (!on) return;

    /* --- where, and which way --- */
    const at = outT.on(h, t, true).clone(), speed = Math.abs(cur.out - was) / dt * outT.total;
    const bob = Math.sin(t * 2.2) * 7 * idle, sway = Math.sin(t * 1.1) * 5 * idle;
    cur.hov = s.still ? 1 : follow(cur.hov, 1 - ss(speed, 90, 620), speed > 300 ? 7 : 2.6, dt);
    outT.u.uEnd.value.set(sway, bob, 0); outT.u.uPin.value.set(h - .03, h);
    outT.u.uHead.value = h; outT.u.uTail.value = -1; outT.u.uFade.value = 1 - gone;
    Pw.set(at.x + sway, at.y + bob, at.z); spark(5, Pw, 110 + 40 * (1 - cur.hov), .26 * (1 - gone), .44 * (1 - gone), .90 * (1 - gone));
    sheet.localToWorld(Pw);

    _s.copy(outT.on(Math.min(1, h + .006), t, true)).sub(outT.on(Math.max(0, h - .006), t, true).clone());
    Y.set(_s.x, -_s.y, _s.z).applyQuaternion(cam.quaternion).normalize();
    Z.copy(camBack).multiplyScalar(.62).addScaledVector(camUp, .78); Z.addScaledVector(Y, -Z.dot(Y)).normalize(); X.crossVectors(Y, Z);
    flyQ.setFromRotationMatrix(_m.makeBasis(X, Y, Z));
    Z.copy(camBack).addScaledVector(camUp, .10).normalize(); Y.copy(camUp).applyAxisAngle(Z, -.10 + Math.sin(t * .9) * .05 * idle); X.crossVectors(Y, Z).normalize(); Y.crossVectors(Z, X);
    hangQ.setFromRotationMatrix(_m.makeBasis(X, Y, Z));
    flyQ.slerp(hangQ, cur.hov);
    if (s.still || !cur.flew) guide.g.quaternion.copy(flyQ); else guide.g.quaternion.slerp(flyQ, 1 - Math.exp(-9 * dt));
    cur.flew = true;

    const span = (s.phone ? 260 : 350) * U / 3.6, gu = guide.u;
    cur.beat += dt * lerp(7.5, 3.4, cur.hov);
    gu.uForm.value = 1; gu.uGhost.value = 1; gu.uSoar.value = 1 - cur.hov;
    gu.uFlap.value = Math.sin(cur.beat) * lerp(.95, .55, cur.hov) * idle; gu.uLag.value = Math.sin(cur.beat - 1.15) * lerp(.9, .6, cur.hov) * idle;
    gu.uPx.value = Math.max(.9, s.ws * 1.4); guide.pu.uPx.value = dpr * Math.max(.5, s.ws * .72); guide.pu.uMist.value = 1;
    gu.uFade.value = (1 - gone) * 1.35;
    guide.g.position.copy(Pw).addScaledVector(Y.set(0, 1, 0).applyQuaternion(guide.g.quaternion), span * .55); guide.g.scale.setScalar(span);
    guide.g.updateMatrixWorld(true);

    /* --- a knot for each thing it has shown. Tied at its tail, where the name
       of it hangs while the bird does; then it falls behind along the thread,
       and the next one is tied in front of it. --- */
    const tail = toScreen(sheet.localToWorld(_s.set(at.x + sway, at.y + bob, at.z).clone()));
    stations.forEach((S, i) => {
      const tied = mark[S.id][1], gap = (150 + (stations.length - 1 - i) * 190) / outT.total;
      const k = ss(h, tied - .008, tied - .001) * (1 - gone), p = outT.on(Math.max(tied, h - gap), t);
      if (h > tied + .002) spark(1 + i, p, 74 * k * (.85 + .15 * Math.sin(t * 2.4 + i * 2)), 1, .66, .36);
      out.knots.push({ id: S.id, x: tail.x, y: tail.y, on: k * cur.hov * (1 - ss(h, tied + .002, tied + .012)) });
    });
  }

  /* The house's colour, spreading over the blocks from where he sits. Returns
     null while there is nothing to say, so the caller writes nothing. */
  const hold = [HOUSE.none.top, HOUSE.none.left, HOUSE.none.right];
  function tint(near) {
    const c = cur.blk, d = Math.abs(c.top[0] - hold[0][0]) + Math.abs(c.top[1] - hold[0][1]) + Math.abs(c.top[2] - hold[0][2]);
    if (d < 1.5 || near < -.6) return null;
    const css = a => `rgb(${a[0] | 0},${a[1] | 0},${a[2] | 0})`;
    return [css(c.top), css(c.left), css(c.right)];
  }

  /* ------------------------------------------------------------------------
     WORDS
     The lines are in the markup. This says which one is up, and keeps the
     hat's beside the hat.
     --------------------------------------------------------------------- */
  const says = sec.querySelector('.lw-says'), btn = sec.querySelector('.lw-hat-btn'), name = sec.querySelector('.lw-name');
  const lines = Object.fromEntries([...says.querySelectorAll('[data-say]')].map(e => [e.dataset.say, e]));
  const knotEl = Object.fromEntries([...sec.querySelectorAll('[data-knot]')].map(e => [e.dataset.knot, e]));
  let sayW = 0, line = null, shown = '', winged = null, pokes = 0, pokeT = -10;

  /* The answer, a letter at a time, out of the hat. Each word is already set to
     the width of the window by outside.css; this only throws the letters. */
  const letters = [...name.querySelectorAll('[data-house="ravenclaw"] i')];
  function cutLetters() {
    /* One light across the word; one a line where it breaks. */
    const [a, b] = letters[0].parentNode.parentNode.children, one = a.offsetTop === b.offsetTop, w1 = a.offsetWidth + b.offsetWidth;
    for (const el of letters) {
      const p = el.parentNode, x = el.offsetLeft - p.offsetLeft + (one && p === b ? a.offsetWidth : 0);
      el.style.setProperty('--w', (one ? w1 : p.offsetWidth) + 'px'); el.style.setProperty('--x', -x + 'px');
    }
    name.dataset.cut = '';
  }
  cutLetters(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(cutLetters);
  let running = [];
  function spell() {
    const Mo = window.Motion; running.forEach(a => a.stop()); running = [];
    if (!Mo || !Mo.animate) return;
    const at = letters.map(el => { const r = el.getBoundingClientRect(); return [out.hat.x - (r.left + r.width / 2), out.hat.y - (r.top + r.height / 2)]; });
    running = letters.map((el, i) => Mo.animate(el, { x: [at[i][0] * .86, 0], y: [at[i][1] * .8, 0], scale: [.12, 1], rotate: [(i - 4) * 7, 0], opacity: [0, 1] },
      { type: 'spring', visualDuration: .46, bounce: .32, delay: .10 + Math.abs(at[i][0]) / VW * .22 }));
  }

  function words(s, house, here, t, said) {
    const q = s.q;
    if (house !== shown) { if (house === 'ravenclaw' && here) { letters.forEach(el => { el.style.transform = ''; }); spell(); } shown = house; sec.dataset.lwHouse = house; }
    const wg = said && (q > Q.wings[0] + .03 || s.w > 0); if (wg !== winged) { winged = wg; sec.toggleAttribute('data-lw-wings', wg); }

    let want = null;
    if (here && s.near > -.3 && s.w < .02) {
      if (house !== 'none' && !said) want = house;
      else if (said) want = null;                                     // it is written behind him
      else if (q > .10 && q < Q.gryffindor[0]) want = 'hello';
      else if (q >= Q.weigh[0]) want = q < Q.eat[0] + .012 ? 'weigh' : ramp(q, Q.eat[0], Q.eat[1]) < BITE[2] + .06 ? 'eat' : 'settles';
      if (t - pokeT < 1.9) want = 'poke' + (1 + pokes % 3);
    }
    if (want !== line) { if (line) lines[line].removeAttribute('data-on'); if (want) lines[want].setAttribute('data-on', ''); line = want; }
    /* Clear of his shoulder where there is room for that, and never past the edge. */
    if (here && line) sayW = lines[line].offsetWidth;
    if (here) says.style.transform = `translate3d(${Math.min(out.hat.x + out.hat.r * (s.phone ? .62 : 1.36), VW - 12 - sayW).toFixed(1)}px,${(out.hat.y + out.hat.r * (s.phone ? .62 : .40)).toFixed(1)}px,0)`;

    const can = here && s.near > -.2 && s.w < .05 && cur.land > .95;
    if (btn.hidden === can) btn.hidden = !can;
    if (can) { const r = out.hat.r * 1.5; btn.style.cssText = `width:${r | 0}px;height:${r | 0}px;transform:translate3d(${(out.hat.x - r / 2) | 0}px,${(out.hat.y - r * .72) | 0}px,0)`; }

    for (const id in knotEl) {
      const k = out.knots.find(k => k.id === id), el = knotEl[id], o = k ? k.on : 0;
      if (el._o !== o) { el._o = o; el.style.opacity = o.toFixed(2); }
      if (o > 0) el.style.transform = `translate3d(${Math.min(k.x + 24, VW - 12 - el.offsetWidth).toFixed(1)}px,${(k.y + 10).toFixed(1)}px,0)`;
    }
  }

  /* Poked: it has nothing to add, and says so. */
  btn.addEventListener('click', () => {
    pokes++; pokeT = performance.now() / 1000; talkT = pokeT; talkFor = 1;
    cur.tipVX += pokes % 2 ? 1.8 : -1.8; cur.tipVZ -= .9; wake();
  });

  return { frame, size() { size(); cutLetters(); } };
}
