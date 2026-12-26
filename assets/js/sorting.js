/* ============================================================================
   The Sorting — the fourth stop in Outside Work, and the thread that leads to it.

   The page opens on a man at a desk, seen from behind. When the film pulls back
   out, his chair is empty. This is where he went.

   A thread leaves the clock at five, runs through I play, I click and I meme,
   ties one knot at each (curiosity, a picky eye, wit), and ends in the hat. The
   hat tries three houses on him, eats the thread, and what it was made of comes
   back out as an eagle.

   What this file owns: one transparent WebGL canvas over .lw-world, and the few
   words that have to stick to things inside it. What it does not own: the
   camera, the blocks or the loop. outside.js has those, and calls frame() once
   per frame with where everything is, so the 3D can never disagree with the
   world it stands in.

   Loaded by outside.js with import() when the section comes near. If it never
   arrives (no WebGL, blocked, slow) the stop still stands: the markup already
   reads "I'm a Ravenclaw" and outside.js leaves a still picture on the block.
   ========================================================================== */

import * as T from '../vendor/three-sorting.js';

const V3 = T.Vector3;
const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, k) => a + (b - a) * k;
const ramp = (v, a, b) => clamp01((v - a) / (b - a));
const smooth = k => k * k * (3 - 2 * k);
const ss = (v, a, b) => smooth(ramp(v, a, b));
/* Frame-rate independent follow: the same feel at 60 and at 120. */
const follow = (cur, to, rate, dt) => lerp(to, cur, Math.exp(-rate * dt));

/* ==========================================================================
   1 · THE SCRIPT
   --------------------------------------------------------------------------
   `q` is the stop's own dwell, 0 to 1, over about 270vh. Everything the hat
   does is placed on it here, so re-timing the scene is editing this block.
   ====================================================================== */
const Q = {
  drop:  [.02, .13],          // the hat comes down
  gryffindor: [.15, .28],
  hufflepuff: [.28, .41],
  slytherin:  [.41, .54],
  weigh: [.54, .78],          // it notices the thread
  eat:   [.605, .77],         // and eats it, a knot at a time
  shout: .78                  // and says it. Played from here, not scrubbed
};
/* When each knot goes down, as a fraction of `eat`. The last one tied is the
   nearest to the hat, so it is wit, then the eye, then curiosity. */
const BITE = { meme: .20, click: .52, play: .84 };

/* light: the colour thrown on him. top/left/right: the three faces of every
   block in frame. `none` is the site's own green, lit by the blue that was
   behind the monitor in the first frame of the page. Slytherin keeps the green
   too. That is the joke. */
const HOUSE = {
  none:       { light: [.40, .52, 1.0],  warm: [1.0, .46, .22], top: '#57C74B', left: '#12784C', right: '#043821' },
  gryffindor: { light: [1.0, .20, .12],  warm: [1.0, .62, .18], top: '#D2402C', left: '#841A18', right: '#3A090D' },
  hufflepuff: { light: [1.0, .70, .14],  warm: [1.0, .84, .40], top: '#EDB52F', left: '#99690F', right: '#3D2A06' },
  slytherin:  { light: [.16, .90, .42],  warm: [.70, .95, .80], top: '#57C74B', left: '#12784C', right: '#043821' },
  ravenclaw:  { light: [.26, .46, 1.0],  warm: [1.0, .62, .30], top: '#4470F2', left: '#1C3CA8', right: '#0A1950' }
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
  uniform float uForm, uFlap, uLag, uFade; uniform vec3 uSrc;
  /* One wing beat: the arm turns at the shoulder, the hand follows late. */
  vec3 wing(vec3 p, float isWing) {
    if (isWing < .5) return p + vec3(0., uFlap * .035, 0.);
    float s = p.x < 0. ? -1. : 1.; vec2 o = vec2(.12, .14), q = vec2(abs(p.x), p.y) - o;
    float a = uFlap * .30; q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q;
    float w = smoothstep(.62, 1.7, abs(p.x)); vec2 o2 = vec2(.7, .45), r = q - o2;
    a = uLag * .42 * w; r = mat2(cos(a), sin(a), -sin(a), cos(a)) * r; q = r + o2;
    return vec3(s * (q.x + o.x), q.y + o.y, p.z + uLag * .22 * w);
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

const EAGLE_FRAG = `
  uniform float uTime, uForm;
  varying float vSide; varying float vU; varying float vA; varying float vTint; varying float vSeed;
  void main() {
    float v = abs(vSide);
    float core = smoothstep(.46, .06, v), skirt = pow(1. - v, 2.6);
    vec3 blue = mix(vec3(.10, .24, .95), vec3(.50, .74, 1.), vU), bronze = vec3(1., .50, .14);
    vec3 c = mix(blue, bronze, vTint);
    /* A shine that runs root to tip, each barb on its own clock. */
    float run = fract(uTime * .22 + vSeed * 3.) * 2.2 - .6;
    float shine = exp(-pow((vU - run) * 5., 2.));
    c = c * skirt * .26 + mix(c, vec3(1.), (.22 + .5 * shine) * (1. - .75 * vTint)) * core * (.44 + shine * .8);
    float ends = smoothstep(0., .06, vU) * smoothstep(1., .80, vU);
    gl_FragColor = vec4(c * vA * ends, 0.);
  }`;

const THREAD_VERT = RIBBON_VERT.replace(/UEPS/g, '0.').replace('PLACE', `
  uniform vec3 uEnd;
  vec3 place(vec3 t, float u) {
    /* Never quite still, but pinned at the hat's lip. */
    float loose = 1. - smoothstep(.97, 1., u);
    t.y += sin(t.x * .011 + uTime * 1.1) * 5. * loose;
    t.x += cos(t.y * .013 - uTime * .9) * 4. * loose;
    return t + uEnd * smoothstep(.955, 1., u);
  }`);

const THREAD_FRAG = `
  uniform float uTime, uHead, uTail, uFade; uniform vec3 uHot;
  varying float vSide; varying float vU; varying float vA; varying float vTint; varying float vSeed;
  void main() {
    if (vU > uHead || vU < uTail) discard;
    float v = abs(vSide), back = uHead - vU;
    float fade = smoothstep(.40, .22, back) * smoothstep(uTail, uTail + .004, vU);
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

/* The light he sits against. Without it a silhouette on a black page is a hole.
   `uRays` opens it into shafts for the verdict. */
const HALO_VERT = `varying vec2 vP; void main() { vP = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const HALO_FRAG = `
  uniform vec3 uCol; uniform float uAmt, uRays, uTime, uFlash; varying vec2 vP;
  float h(float n) { return fract(sin(n) * 43758.5453); }
  float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h(i), h(i + 1.), f); }
  void main() {
    float r = length(vP), a = atan(vP.x, vP.y);
    float g = exp(-r * r * 7.5) * .62 + exp(-r * r * 2.6) * .16;
    float ray = n1(a * 5. + uTime * .16 + 40.) * n1(a * 11. - uTime * .11 + 90.);
    g += ray * uRays * exp(-r * 2.3) * smoothstep(.02, .22, r) * 1.1;
    g += uFlash * exp(-r * r * 3.2) * .9;
    g *= smoothstep(1., .55, r);
    /* A dither the width of one 8-bit step: this is a very dark gradient over
       a very large area, and it bands without it. */
    float d = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.;
    gl_FragColor = vec4(uCol * g * uAmt + d, 0.);
  }`;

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
   feather is three threads: the shaft and its two edges.
   ====================================================================== */
function buildEagle() {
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
    add(mid, tint * .5, order, wing, 2.1); add(l, tint, order, wing, 2.7); add(r, tint, order, wing, 2.7);
  };
  const D = Math.PI / 180;
  for (const s of [-1, 1]) {
    const arm = new T.CatmullRomCurve3([new V3(.10, .12, 0), new V3(.40, .40, 0), new V3(.78, .60, 0), new V3(1.04, .60, 0)]);
    const F = 23;
    for (let i = 0; i < F; i++) {
      const t = i / (F - 1), root = arm.getPoint(t);
      const ang = (t < .5 ? lerp(-100, -74, t / .5) : lerp(-74, 58, Math.pow((t - .5) / .5, 1.12))) * D;
      const len = t < .5 ? lerp(.40, .60, t / .5) : lerp(.60, .92, Math.sin(Math.PI * .5 * Math.min(1, (t - .5) / .34))) - .16 * ramp(t, .86, 1);
      feather(root, ang, len, .034 + .010 * t, (t < .5 ? .10 : -.22) , 0, .18 + t * .62, 1, s, 0);
    }
    for (const [n, k, off, tint, z] of [[17, .50, .02, .25, .015], [20, .27, .05, 1, .03]]) {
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
  for (let i = -4; i <= 4; i++) feather(new V3(i * .018, -.40, 0), (-90 + i * 7.5) * D, .60 - Math.abs(i) * .022, .040, 0, i % 2 ? .0 : .35, .05 + Math.abs(i) * .03, 0, 1, -.02);
  /* body: two flanks and the scales between them */
  const half = y => .165 * Math.sqrt(clamp01(1 - Math.pow((y + .06) / .42, 2))) + .012;
  for (const s of [-1, 1]) { const p = []; for (let i = 0; i <= 22; i++) { const y = lerp(.34, -.46, i / 22); p.push(new V3(s * half(y), y, .05)); } add(p, .15, .05, 0, 2.6); }
  for (let row = 0; row < 11; row++) {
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
const SEAT = .80;

function stool() {
  const g = new T.Group();
  const m = new T.MeshStandardMaterial({ color: '#17110d', roughness: .8 });
  const seat = new T.Mesh(new T.CylinderGeometry(.205, .19, .05, 40), m); seat.position.y = SEAT - .025; g.add(seat);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + i * Math.PI / 2, top = new V3(Math.cos(a) * .13, SEAT - .04, Math.sin(a) * .13), bot = new V3(Math.cos(a) * .235, 0, Math.sin(a) * .235);
    const leg = new T.Mesh(new T.CylinderGeometry(.019, .015, top.distanceTo(bot), 12), m);
    leg.position.copy(top).lerp(bot, .5);
    leg.quaternion.setFromUnitVectors(new V3(0, 1, 0), top.clone().sub(bot).normalize()); g.add(leg);
  }
  const ring = new T.Mesh(new T.TorusGeometry(.196, .011, 8, 44), m); ring.rotation.x = Math.PI / 2; ring.position.y = .30; g.add(ring);
  return { g, m };
}

/* Point a bone's child in a direction given in the model's own space. Reads
   better than a page of Euler angles and survives the rig's odd rest rotations. */
const _q = new T.Quaternion(), _q2 = new T.Quaternion();
function aim(bone, child, dir) {
  bone.updateWorldMatrix(true, true);
  const p = bone.getWorldPosition(new V3()), c = child.getWorldPosition(new V3()).sub(p).normalize();
  const r = new T.Quaternion().setFromUnitVectors(c, dir.clone().normalize());
  bone.quaternion.copy(bone.parent.getWorldQuaternion(_q).invert().multiply(r).multiply(bone.getWorldQuaternion(_q2)));
  bone.updateWorldMatrix(true, true);
}
/* A joint that can be nudged about model-space axes on top of its rest pose. */
function joint(bone) {
  const rest = bone.quaternion.clone(), inv = bone.parent.getWorldQuaternion(new T.Quaternion()).invert();
  const ax = [new V3(1, 0, 0), new V3(0, 1, 0), new V3(0, 0, 1)].map(v => v.applyQuaternion(inv));
  return (x, y, z) => {
    bone.quaternion.copy(rest);
    if (z) bone.quaternion.premultiply(_q.setFromAxisAngle(ax[2], z));
    if (x) bone.quaternion.premultiply(_q.setFromAxisAngle(ax[0], x));
    if (y) bone.quaternion.premultiply(_q.setFromAxisAngle(ax[1], y));
  };
}

function buildMan(gltf, rim) {
  const g = new T.Group(), bones = {}, mats = [];
  gltf.scene.traverse(o => {
    if (o.isBone) bones[o.name.replace(/_\d+$/, '')] = o;
    if (!o.isMesh) return;
    o.frustumCulled = false;
    const name = o.material.name, glass = /Glasses/.test(name);
    /* All of him is one near-black. The parts differ by a hair, enough that a
       collar and a sleeve exist when the light finds them and not before. */
    const tone = /Skin|Body/.test(name) ? '#1b1518' : /Hair/.test(name) ? '#060608' : /Top/.test(name) ? '#0d1220' : /Foot/.test(name) ? '#1a1a1f' : glass ? '#05060a' : '#0b0b10';
    const m = new T.MeshStandardMaterial({ color: tone, roughness: glass ? .25 : .82, metalness: 0, normalMap: o.material.normalMap || null });
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, rim, { uLit: { value: /Bottom/.test(name) ? .06 : /Foot/.test(name) ? .09 : .26 }, uEdge: { value: /Bottom/.test(name) ? .42 : /Foot/.test(name) ? .7 : 1 } });
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uRimL, uRimR; uniform float uRim, uLit, uEdge;')
        .replace('#include <opaque_fragment>', `
          float fr = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.);
          outgoingLight = outgoingLight * uLit + fr * uRim * uEdge * (uRimL * smoothstep(-.15, .9, -normal.x) + uRimR * smoothstep(-.15, .9, normal.x)) * (.30 + .70 * smoothstep(-.5, .8, normal.y));
          #include <opaque_fragment>`);
    };
    o.material = m; mats.push(m);
  });
  g.add(gltf.scene); g.updateMatrixWorld(true);

  const b = bones;
  gltf.scene.position.y = SEAT + .098 - 1.019;
  gltf.scene.position.z = -.045;
  g.updateMatrixWorld(true);
  const tilt = (bone, x) => { bone.updateWorldMatrix(true, true); joint(bone)(x, 0, 0); };
  tilt(b.Spine, .07); tilt(b.Spine1, .07); tilt(b.Spine2, .05); tilt(b.Neck, -.05);
  for (const [L, s] of [['Left', 1], ['Right', -1]]) {
    aim(b[L + 'Shoulder'], b[L + 'Arm'], new V3(s * 1, .20, .04));
    aim(b[L + 'Arm'], b[L + 'ForeArm'], new V3(s * .30, -1, -.02));
    aim(b[L + 'ForeArm'], b[L + 'Hand'], new V3(s * -.10, -1, .20));
    aim(b[L + 'UpLeg'], b[L + 'Leg'], new V3(s * .13, -.09, 1));
    aim(b[L + 'Leg'], b[L + 'Foot'], new V3(s * -.03, -1, -.10));
    aim(b[L + 'Foot'], b[L + 'ToeBase'], new V3(s * .10, -.62, .8));
    /* Fingers curled over the edge of the seat. */
    for (const f of ['Index', 'Middle', 'Ring', 'Pinky'])
      for (const [n, a] of [[1, .5], [2, .6], [3, .4]]) { const k = b[`${L}Hand${f}${n}`]; if (k) joint(k)(0, 0, -s * a); }
  }
  g.updateMatrixWorld(true);
  const J = {};
  for (const n of ['Spine1', 'Spine2', 'Neck', 'Head', 'LeftLeg', 'RightLeg', 'LeftShoulder', 'RightShoulder', 'LeftFoot', 'RightFoot']) J[n] = joint(b[n]);
  return { g, bones: b, J };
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
          outgoingLight += fr * uRim * .55 * (uRimL * smoothstep(-.1, .9, -normal.x) + uRimR * smoothstep(-.1, .9, normal.x));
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
/* The camera aims a metre up; the sheet the page is matched on runs through his
   feet, which is this much further away. */
const REACH = DIST + Math.sin(PITCH);
/* Design pixels to a metre. The world is authored at 1920x1080. */
const PPM = 262;

export async function mount({ sec, stage, base, stations, light, wake }) {
  const canvas = document.createElement('canvas');
  canvas.className = 'lw-gl'; canvas.setAttribute('aria-hidden', 'true');
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0, 0); renderer.toneMapping = T.NoToneMapping;

  const loader = new T.GLTFLoader();
  const [manG, hatG] = await Promise.all([loader.loadAsync(base + 'models/man.glb'), loader.loadAsync(base + 'models/hat.glb')]);

  const scene = new T.Scene(), cam = new T.PerspectiveCamera(FOV, 1, .5, 40);
  cam.position.set(0, 1 + Math.sin(PITCH) * DIST, Math.cos(PITCH) * DIST); cam.lookAt(0, 1, 0); cam.updateMatrixWorld(true);

  /* --- light --- */
  const rim = { uRimL: { value: new T.Color() }, uRimR: { value: new T.Color() }, uRim: { value: 1 } };
  const sky = new T.HemisphereLight('#8fa2d8', '#1a1420', .75); scene.add(sky);
  const back = new T.DirectionalLight('#ffffff', 2.4); back.position.set(-2.4, 2.6, -2.2); scene.add(back);
  const side = new T.DirectionalLight('#ffffff', 1.6); side.position.set(2.8, 1.6, -1.2); scene.add(side);
  const face = new T.DirectionalLight('#ffe2c4', 1.15); face.position.set(-1.6, 1.4, 3.2); scene.add(face);

  /* --- him, his stool, the hat --- */
  const turn = new T.Group(); scene.add(turn);
  const st = stool(); turn.add(st.g);
  const man = buildMan(manG, rim); turn.add(man.g);
  const hatU = { uJaw: { value: 0 }, uBrow: { value: 0 }, uFlop: { value: 0 }, uSquash: { value: 0 }, uGlow: { value: 0 }, uTip: { value: new T.Vector2() } };
  const hat = buildHat(hatG, hatU, rim); scene.add(hat);
  const HAT_SCALE = 1.24;
  /* Where it sits, held against the head bone so it goes where the head goes. */
  const head = man.bones.Head;
  man.g.updateMatrixWorld(true);
  const seatM = new T.Matrix4().compose(new V3(-.004, 1.622, .035), new T.Quaternion().setFromEuler(new T.Euler(-.05, .05, .045)), new V3(1, 1, 1))
    .premultiply(head.matrixWorld.clone().invert());

  /* --- the camera-facing sheet the thread is drawn on: design pixels, origin
     at the foot of the stool, z toward the reader --- */
  const sheet = new T.Group(); sheet.quaternion.copy(cam.quaternion); sheet.scale.set(1 / PPM, -1 / PPM, 1 / PPM); scene.add(sheet);

  const common = { uRes: { value: new T.Vector2(1, 1) }, uPx: { value: 1 }, uTime: { value: 0 } };

  /* --- halo --- */
  const halo = new T.Mesh(new T.PlaneGeometry(8.4, 8.4), new T.ShaderMaterial({ vertexShader: HALO_VERT, fragmentShader: HALO_FRAG, ...GLOW,
    uniforms: { uCol: { value: new T.Color() }, uAmt: { value: 1 }, uRays: { value: 0 }, uFlash: { value: 0 }, uTime: common.uTime } }));
  halo.quaternion.copy(cam.quaternion); halo.position.set(0, 1.35, -1.6); halo.renderOrder = -5; scene.add(halo);
  /* The block he sits on is in the page, under this canvas, and light added
     over it would wash its colour out. So its outline is cut from the halo:
     drawn into depth first, then depth is cleared for everything after. */
  halo.material.transparent = false;
  halo.onAfterRender = () => renderer.clearDepth();
  const plinth = (() => {
    const o = [[0, 228.2], [397.6, 0], [714.2, 182.4], [715, 275.7], [317.4, 508], [0, 321.5]].map(([x, y]) => [(x - 357) * .995 + 357 - 338.2, (y - 254) * .994 + 254 - 309.5]);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(o.flatMap(([x, y]) => [x, y, 0])), 3)); g.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5]);
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ colorWrite: false, side: T.DoubleSide })); m.frustumCulled = false; m.renderOrder = -6; sheet.add(m); return m;
  })();

  /* --- eagle --- */
  const strands = buildEagle();
  const eU = { ...common, uForm: { value: 0 }, uFlap: { value: 0 }, uLag: { value: 0 }, uFade: { value: 1 }, uSrc: { value: new V3() } };
  const eagle = new T.Group(); scene.add(eagle);
  const eMesh = new T.Mesh(ribbons(strands), new T.ShaderMaterial({ vertexShader: EAGLE_VERT, fragmentShader: EAGLE_FRAG, uniforms: eU, side: T.DoubleSide, ...GLOW }));
  eMesh.frustumCulled = false; eMesh.renderOrder = -2; eagle.add(eMesh);
  const dust = (() => {
    const rnd = seeded(3), n = light ? 900 : 2200, P = new Float32Array(n * 3), M = new Float32Array(n * 4), U = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const s = strands[(rnd() * strands.length) | 0], j = (rnd() * s.pts.length) | 0, p = s.pts[j];
      P.set([p.x, p.y, p.z], i * 3); M.set([rnd(), s.meta[1], rnd() < .3 ? 1 : 0, s.meta[3]], i * 4); U[i] = j / (s.pts.length - 1);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('aMeta', new T.BufferAttribute(M, 4)); g.setAttribute('aU', new T.BufferAttribute(U, 1));
    const m = new T.Points(g, new T.ShaderMaterial({ vertexShader: DUST_VERT, fragmentShader: DUST_FRAG, uniforms: eU, ...GLOW }));
    m.frustumCulled = false; eagle.add(m); return m;
  })();

  /* --- sparks: head of the thread, three knots, the hat's mouth --- */
  const SP = 5, spG = new T.BufferGeometry();
  const spP = new Float32Array(SP * 3), spS = new Float32Array(SP), spC = new Float32Array(SP * 3);
  spG.setAttribute('position', new T.BufferAttribute(spP, 3)); spG.setAttribute('aSize', new T.BufferAttribute(spS, 1)); spG.setAttribute('aCol', new T.BufferAttribute(spC, 3));
  const sparks = new T.Points(spG, new T.ShaderMaterial({ vertexShader: SPARK_VERT, fragmentShader: SPARK_FRAG, uniforms: { uPx: common.uPx }, ...GLOW }));
  sparks.frustumCulled = false; sheet.add(sparks);
  const spark = (i, p, size, r, g, b) => { spP[i * 3] = p.x; spP[i * 3 + 1] = p.y; spP[i * 3 + 2] = p.z; spS[i] = size; spC[i * 3] = r; spC[i * 3 + 1] = g; spC[i * 3 + 2] = b; };

  /* --- the three figures, as holes ---
     The robots are pictures in the page, under this canvas. To let the thread
     go behind them, each one is drawn here too, into depth and not into colour:
     an invisible cut-out exactly over the visible one. */
  const holes = new Map();
  const texL = new T.TextureLoader();
  function hole(f) {
    let h = holes.get(f.id);
    if (!h) {
      h = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ alphaTest: .55, colorWrite: false, side: T.DoubleSide }));
      h.visible = false; h.renderOrder = -4; h.frustumCulled = false; sheet.add(h); holes.set(f.id, h);
      texL.load(f.src, t => { h.material.map = t; h.material.needsUpdate = true; h.userData.ok = true; });
    }
    return h;
  }

  /* ------------------------------------------------------------------------
     THE THREAD'S PATH
     Laid once in design pixels, relative to the foot of the stool, and rebuilt
     only when the layout changes. The world slides past; the path does not move
     within it.
     --------------------------------------------------------------------- */
  let thread = null, path = null, pathKey = '';
  const tU = { ...common, uHead: { value: 0 }, uTail: { value: 0 }, uFade: { value: 1 }, uHot: { value: new T.Color(1, .62, .30) }, uEnd: { value: new V3() } };
  const LIP = new V3(0, -505, 70);        // the hat's mouth, about. uEnd corrects it

  function layThread(s) {
    const key = [s.spacing, s.phone, s.clock.x | 0, s.clock.y | 0].join();
    if (key === pathKey) return; pathKey = key;
    /* The stops are closer together on a phone, so it swings out less between
       them; at the desktop's reach it would have to double back. */
    const wide = s.phone ? .55 : 1, pts = [], mark = {};
    const push = (x, y, z) => pts.push(new V3(x, y, z));
    /* It starts lying on the clock, at five. */
    push(s.clock.x, s.clock.y, 0); push(s.clock.x + 40, s.clock.y - 60, 10);
    push(s.clock.x + 150, s.clock.y - 210, 20);
    stations.forEach((S, i) => {
      const x = (S.t - s.sortT) * s.spacing * s.AX + S.dx, y = (S.t - s.sortT) * s.spacing * s.AY;
      const H = S.h, R = S.r, turns = 1.62, N = 26;
      if (i || !s.phone) push(x - R * lerp(1.0, 2.1, (wide - .55) / .45), y + 60, -10);
      mark[S.id] = [0, 0]; mark[S.id][0] = pts.length;
      for (let k = 0; k <= N; k++) {
        const u = k / N, a = -2.5 + u * turns * Math.PI * 2, r = R * (1 - .18 * u);
        push(x + Math.cos(a + Math.PI / 2) * r, y - 20 - H * u + Math.sin(a + Math.PI / 2) * r * .26, Math.sin(a + Math.PI / 2) * 120);
      }
      push(x + R * .95, y - H - 66, 40);
      mark[S.id][1] = pts.length - 1;
      push(x + R * 2.6 * wide, y - H - 60, 20);
    });
    /* Him: in from the left, two and a half turns up, and in at the mouth. */
    push(s.phone ? -300 : -430, 40, -40);
    mark.coil = [pts.length, 0];
    const N = 42;
    for (let k = 0; k <= N; k++) {
      const u = k / N, a = -2.2 + u * 2.55 * Math.PI * 2, r = lerp(215, 150, u);
      push(Math.cos(a + Math.PI / 2) * r, -24 - 400 * u + Math.sin(a + Math.PI / 2) * r * .24, Math.sin(a + Math.PI / 2) * r * 1.0);
    }
    mark.coil[1] = pts.length - 1;
    push(-168, -452, 120); push(-88, LIP.y + 26, 150); push(LIP.x, LIP.y, LIP.z);

    const c = new T.CatmullRomCurve3(pts, false, 'centripetal');
    c.arcLengthDivisions = 3000;
    const n = s.phone ? 1100 : 1700, L = c.getLengths(), total = L[L.length - 1];
    const sp = [], u = [];
    for (let i = 0; i <= n; i++) { sp.push(c.getPointAt(i / n)); u.push(i / n); }
    const at = i => L[Math.round(i / (pts.length - 1) * (L.length - 1))] / total;
    path = { sp, n, total, m: {} };
    for (const k in mark) path.m[k] = [at(mark[k][0]), at(mark[k][1])];
    const geo = ribbons([{ pts: sp, u, w: 7, meta: [0, 0, 0, 0] }]);
    if (thread) { thread.geometry.dispose(); thread.geometry = geo; }
    else {
      thread = new T.Mesh(geo, new T.ShaderMaterial({ vertexShader: THREAD_VERT, fragmentShader: THREAD_FRAG, uniforms: tU, side: T.DoubleSide, ...GLOW }));
      thread.frustumCulled = false; thread.renderOrder = 2; sheet.add(thread);
    }
  }
  const _p = new V3();
  function onPath(u, t) {
    const f = clamp01(u) * path.n, i = Math.min(path.n - 1, f | 0);
    _p.copy(path.sp[i]).lerp(path.sp[i + 1], f - i);
    const loose = 1 - ss(u, .97, 1), e = ss(u, .955, 1);
    const x = _p.x; _p.y += Math.sin(x * .011 + t * 1.1) * 5 * loose; _p.x += Math.cos(_p.y * .013 - t * .9) * 4 * loose;
    return _p.addScaledVector(tU.uEnd.value, e);
  }
  /* Scroll to thread: it leaves the clock at five, is at each figure's feet as
     that stop arrives, climbs round it through the dwell, and moves on. */
  function headAt(p, q, s) {
    const m = path.m, K = [[s.clockP, 0]];
    for (const S of stations) { const [a, b] = m[S.id], [p0, p1] = S.p; K.push([p0 - .012, a], [lerp(p0, p1, .72), b], [p1, b + .002]); }
    K.push([s.sortP[0] - .006, m.coil[0]]);
    const at = k => lerp(s.sortP[0], s.sortP[1], k);
    K.push([at(.14), lerp(m.coil[0], m.coil[1], .30)], [at(.53), m.coil[1]], [at(.60), 1], [2, 1]);
    if (p <= K[0][0]) return 0;
    for (let i = 1; i < K.length; i++) if (p <= K[i][0]) return lerp(K[i - 1][1], K[i][1], smooth(ramp(p, K[i - 1][0], K[i][0])));
    return 1;
  }

  /* ------------------------------------------------------------------------
     STATE
     --------------------------------------------------------------------- */
  let dpr = 1, W = 0, H = 0, last = 0;
  const cur = { q: 0, head: 0, light: [...HOUSE.none.light], warm: [...HOUSE.none.warm], blk: { top: [...HOUSE.none.top], left: [...HOUSE.none.left], right: [...HOUSE.none.right] },
    cast: 0, jaw: 0, brow: 0, tipX: 0, tipVX: 0, tipZ: 0, tipVZ: 0, yaw: Math.PI, look: 0, lookY: 0, lean: 0, land: 0 };
  let talkT = -10, talkFor = 0, shoutT = -1, lastHouse = 'none', verdict = 0;
  let mx = 0, my = 0;
  addEventListener('pointermove', e => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  const prevYaw = { v: Math.PI, y: 0 };
  const hoverP = new V3(), hoverQ = new T.Quaternion(), landP = new V3(), landQ = new T.Quaternion(), _m = new T.Matrix4(), _s = new V3(), _e = new T.Euler();
  const mouth = new V3(), out = { say: { x: 0, y: 0 }, knots: [], hat: { x: 0, y: 0, r: 0 }, verdict: 0 };

  function size() {
    W = innerWidth; H = innerHeight;
    dpr = Math.min(devicePixelRatio || 1, light ? 1.6 : 1.75);
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
    common.uRes.value.set(W, H);
  }
  size();

  /* Everything is drawn once, off the page, before any of it is needed. The
     eagle is six hundred strands and three shaders, and the frame it would
     otherwise be compiled and uploaded on is the shout. */
  await renderer.compileAsync(scene, cam);
  renderer.render(scene, cam); renderer.clear();
  stage.querySelector('.lw-world').after(canvas);

  const toScreen = v => { _p.copy(v).project(cam); return { x: (_p.x + 1) / 2 * W, y: (1 - _p.y) / 2 * H }; };
  const toSheet = v => sheet.worldToLocal(v.clone());

  /* ------------------------------------------------------------------------
     FRAME
     s: { now, p, q, near, ax, ay, ws, spacing, phone, AX, AY, clock, clockP,
          sortP, sortT, figures, still }
     --------------------------------------------------------------------- */
  function frame(s) {
    const t = s.still ? 4 : s.now / 1000, dt = s.still ? 1 : Math.min(.05, Math.max(.001, t - last)); last = t;
    layThread(s);

    /* --- lens: put the foot of the stool on its spot on the block --- */
    const ppm = s.ws * PPM * (s.zoom || 1);
    cam.aspect = W / H; cam.zoom = ppm / (H / (2 * Math.tan(FOV * Math.PI / 360) * REACH));
    cam.updateProjectionMatrix();
    _p.set(0, 0, 0).project(cam);
    cam.projectionMatrix.elements[8] -= (s.ax / W * 2 - 1) - _p.x;
    cam.projectionMatrix.elements[9] -= (1 - s.ay / H * 2) - _p.y;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    common.uTime.value = t; common.uPx.value = Math.max(.8, s.ws * 1.3);
    sparks.material.uniforms.uPx = { value: dpr * Math.max(.62, s.ws) };
    dust.material.uniforms.uPx = { value: dpr * Math.max(.62, s.ws) };

    /* --- progress --- */
    cur.q = follow(cur.q, s.q, 9, dt);
    const q = cur.q;
    const here = s.near > -1.05 && s.near < .97;                 // is the stop in reach at all
    turn.visible = hat.visible = halo.visible = plinth.visible = here;

    /* The verdict plays on its own clock once the scroll has reached it: a
       shout that waits for the scrollbar is not a shout. Scrolling back past
       it takes it back, quickly. */
    const said = s.q >= Q.shout || s.near > .02;
    if (said && shoutT < 0) shoutT = t;
    if (!said) shoutT = -1;
    verdict = s.still ? (said ? 1 : 0) : said ? Math.min(1, verdict + dt / 2.3) : Math.max(0, verdict - dt / .55);
    const since = shoutT < 0 ? 99 : s.still ? 5 : t - shoutT;

    const house = houseAt(s.q >= Q.shout || s.near > .02 ? 1 : s.near < -.35 ? 0 : s.q);
    if (house !== lastHouse) { lastHouse = house; talkT = t; talkFor = house === 'ravenclaw' ? .9 : house === 'none' ? .8 : 1.5; }

    const rate = house === 'ravenclaw' ? 7 : 4.5, G = HOUSE[house];
    for (let i = 0; i < 3; i++) {
      cur.light[i] = follow(cur.light[i], G.light[i], rate, dt); cur.warm[i] = follow(cur.warm[i], G.warm[i], rate, dt);
      for (const f of ['top', 'left', 'right']) cur.blk[f][i] = follow(cur.blk[f][i], G[f][i], rate, dt);
    }
    cur.cast = follow(cur.cast, house === 'none' ? 0 : 1, 5, dt);

    /* --- the thread --- */
    const hTo = headAt(s.p, s.q, s);
    cur.head = Math.abs(hTo - cur.head) > .5 ? hTo : follow(cur.head, hTo, 7, dt);
    const pull = ramp(q, Q.eat[0], Q.eat[1]), slurp = pull > 0 && pull < 1 ? 1 : 0;
    tU.uHead.value = cur.head;
    tU.uTail.value = Math.max(cur.head - .42, lerp(cur.head > .99 ? path.m.coil[0] - .02 : -1, 1, pull));
    if (pull <= 0) tU.uTail.value = cur.head - .42;
    thread.visible = cur.head > .0005 && pull < 1 && verdict < .05;

    if (here) actors(s, q, t, dt, since, pull, slurp);

    /* --- sparks and knots --- */
    const hp = onPath(cur.head, t), alive = thread.visible ? 1 : 0;
    spark(0, hp, 120 * alive * (1 - pull), 1, .74, .48);
    out.knots.length = 0;
    stations.forEach((S, i) => {
      const tied = path.m[S.id][1], gap = (420 + (2 - i) * 210) / path.total;
      let u = Math.max(tied, cur.head - gap * (cur.head > .93 ? 1 : 1.6));
      /* When it eats, they come with it. */
      if (pull > 0) u = Math.min(1, lerp(u, 1, pull / BITE[S.id]));
      const on = ss(cur.head, tied - .004, tied + .001) * (u < .999 ? 1 : 0) * alive;
      const p = onPath(u, t), tw = .85 + .15 * Math.sin(t * 2.4 + i * 2);
      spark(1 + i, p, 78 * on * tw, 1, .66, .36);
      const w = toScreen(sheet.localToWorld(p.clone()));
      /* A name shows from the moment its knot is tied until the thread starts
         round the next figure, and all three come back for the walk to the
         stool. In between they would sit on somebody's face. */
      const next = stations[i + 1], a = next ? path.m[next.id][0] : 1, end = path.m[stations[stations.length - 1].id][1];
      const name = 1 - ss(cur.head, a - .010, a + .012) * (s.phone ? 1 : 1 - ss(cur.head, end + .012, end + .03));
      out.knots.push({ id: S.id, x: w.x, y: w.y, on: on * name });
    });
    const glow = here ? Math.max(hatU.uJaw.value * .5 * slurp, Math.exp(-Math.pow((since - .28) * 3.2, 2)) * 1.6) : 0;
    const mp = here ? toSheet(mouth) : hp;
    spark(4, mp, here ? 380 * Math.min(1, glow) : 0, .34 * glow, .50 * glow, .85 * glow); hatU.uGlow.value = glow * .9;
    spG.attributes.position.needsUpdate = spG.attributes.aSize.needsUpdate = spG.attributes.aCol.needsUpdate = true;

    /* --- cut-outs --- */
    for (const f of s.figures) {
      const h = hole(f), show = f.on && h.userData.ok;
      h.visible = !!show; if (!show) continue;
      h.position.set((f.x + f.w / 2 - s.ax) / s.ws, (f.y + f.h / 2 - s.ay) / s.ws, 0);
      h.scale.set(f.w / s.ws, -f.h / s.ws, 1);
    }

    /* His block dissolves on the way to Contact, and nobody sits on nothing. */
    const go = 1 - ss(s.near, .42, .92);
    if (go !== cur.go) { cur.go = go; canvas.style.opacity = go; }
    /* On the title card and at Contact there is nothing here to draw. */
    const any = here || thread.visible;
    if (any) renderer.render(scene, cam); else if (cur.any) renderer.clear();
    cur.any = any;
    out.tint = tint(s.near); out.pan = 84 * ss(verdict, 0, .45) * (1 - ss(s.near, .1, .9));
    words(s, house, here, t);
    return out;
  }

  function actors(s, q, t, dt, since, pull, slurp) {
    const said = verdict > 0, idle = s.still ? 0 : 1;
    const boom = said ? Math.exp(-since * 2.6) : 0;                 // the kick, gone in a second

    /* --- he turns to face us --- */
    const arrive = ss(s.near, -.62, 0) * .45 + ss(q, 0, Q.gryffindor[0]) * .55;
    const yaw = lerp(Math.PI * 1.06, -.30, arrive);
    cur.yaw = s.still ? yaw : follow(cur.yaw, yaw, 6, dt);
    turn.rotation.y = cur.yaw;

    const landTo = ss(q, Q.drop[0], Q.drop[1]);
    cur.land = landTo;
    const weight = ss(landTo, .82, 1);

    /* --- him --- */
    const J = man.J, br = Math.sin(t * 1.5) * idle, up = said ? ss(since, .5, 1.6) : 0;
    const dip = weight * (.13 + .10 * Math.exp(-Math.pow((q - Q.drop[1] - .002) * 60, 2)));
    const lookX = mx * .10 * weight * idle;
    J.Spine1(br * .008 + boom * -.10, 0, 0); J.Spine2(br * .010 + dip * .25 - up * .06, 0, 0);
    J.Neck(dip * .5 - up * .16, lookX, 0);
    J.Head(dip * .5 - up * .26 + Math.sin(t * .7) * .015 * idle, lookX + Math.sin(t * .43) * .04 * idle, cur.lean * .5);
    const shrug = weight * .03 + boom * .20;
    J.LeftShoulder(0, 0, shrug); J.RightShoulder(0, 0, -shrug);
    /* His feet do not reach the floor, so they swing. More once he knows. */
    const sw = (.07 + .12 * up) * idle, f = 1.5 + .9 * up;
    J.LeftLeg(Math.sin(t * f) * sw - .02, 0, 0); J.RightLeg(Math.sin(t * f + 2.5) * sw + .05, 0, 0);
    J.LeftFoot(Math.sin(t * f - .6) * sw * .8, 0, 0); J.RightFoot(Math.sin(t * f + 1.9) * sw * .8, 0, 0);
    man.g.updateMatrixWorld(true);

    /* --- the hat: hanging, then his --- */
    const h = 1 - landTo, bob = Math.sin(t * 1.25) * .025 * idle;
    hoverP.set(Math.sin(t * .8) * .02 * idle - .02, 1.66 + .50 * h + .52 * (1 - ss(s.near, -.7, -.05)) + bob * h, .02);
    hoverQ.setFromEuler(_e.set(-.06 + my * .10 * idle, -.12 + mx * .30 * idle + Math.sin(t * .6) * .10 * idle, Math.sin(t * .9) * .05 * idle));
    turn.updateMatrixWorld(true);
    _m.multiplyMatrices(head.matrixWorld, seatM).decompose(landP, landQ, _s);
    const k = ss(landTo, .25, 1);
    hat.position.copy(hoverP).lerp(landP, k);
    /* Before it lands it faces the reader, whichever way he is facing. */
    hat.quaternion.copy(hoverQ).slerp(landQ, ss(landTo, .15, .9));

    /* --- its opinions --- */
    const H = lastHouse;
    const lean = H === 'gryffindor' ? .11 : H === 'hufflepuff' ? -.10 : H === 'slytherin' ? .06 : 0;
    cur.lean = follow(cur.lean, lean * weight, 4, dt);
    hat.rotateZ(cur.lean * .55); hat.rotateY((mx * .16 + Math.sin(t * .5) * .05) * weight * idle);
    const tremble = slurp * .012 * idle; hat.rotateZ(Math.sin(t * 31) * tremble);

    const talk = t - talkT, talking = talk > 0 && talk < talkFor && (weight > .5 || said) ? 1 : 0;
    const flap = Math.abs(Math.sin(t * 10.5)) * (.55 + .45 * Math.sin(t * 4.3 + 1)) * Math.min(1, (talkFor - talk) * 5);
    let jaw = talking * flap * .34 + slurp * (.17 + .05 * Math.sin(t * 17));
    if (said) jaw = Math.max(since < 1.5 ? .62 * ss(since, 0, .12) * (1 - ss(since, .95, 1.45)) : 0, .05);
    cur.jaw = s.still ? jaw : follow(cur.jaw, jaw, 26, dt);
    hatU.uJaw.value = cur.jaw;
    const brow = said ? 1 : H === 'slytherin' ? -.9 : talking ? .7 : H === 'none' && q > .6 ? -.8 : .1 + .3 * Math.sin(t * .9);
    cur.brow = follow(cur.brow, brow, 7, dt); hatU.uBrow.value = cur.brow;

    /* A gulp for each knot, a squash when it lands, a stretch when it shouts. */
    let gulp = 0; for (const g of Object.values(BITE)) gulp += Math.exp(-Math.pow((pull - g) * 16, 2));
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
    hat.scale.setScalar(HAT_SCALE * (1 + boom * .10));
    hat.updateMatrixWorld(true);
    mouth.set(.004, .082, .150).applyMatrix4(hat.matrixWorld);

    /* The thread's last inch goes to wherever the mouth is now. */
    const ml = toSheet(mouth); tU.uEnd.value.set(ml.x - LIP.x, ml.y - LIP.y, ml.z - LIP.z);

    /* --- light --- */
    const L = cur.light, Wm = cur.warm, inL = ss(s.near, -.8, -.15) * (1 - ss(s.near, .35, .95));
    const cast = cur.cast;
    rim.uRimL.value.setRGB(L[0], L[1], L[2]); rim.uRimR.value.setRGB(Wm[0], Wm[1], Wm[2]);
    rim.uRim.value = (1.55 + .5 * cast + boom * 2.6) * inL;
    back.color.setRGB(L[0], L[1], L[2]); back.intensity = (3.2 + 2.2 * cast + 8 * boom) * inL;
    side.color.setRGB(Wm[0], Wm[1], Wm[2]); side.intensity = (2.0 + 1.2 * cast) * inL;
    face.color.setRGB(lerp(1, L[0], cast * .45), lerp(.88, L[1], cast * .45), lerp(.76, L[2], cast * .45));
    face.intensity = (1.5 + .4 * cast) * inL; sky.intensity = (.8 + .3 * cast) * inL;
    const hu = halo.material.uniforms;
    hu.uCol.value.setRGB(L[0], L[1], L[2]); hu.uAmt.value = (.42 + .30 * cast + .14 * Math.sin(t * .8) * .3) * inL;
    hu.uRays.value = said ? ss(since, .15, 1.3) * .95 : 0; hu.uFlash.value = boom * ss(since, 0, .07) * .85;
    halo.position.y = 1.35 + .2 * (said ? ss(since, 0, 1.4) : 0);

    /* --- the eagle --- */
    eagle.visible = verdict > .02;
    if (eagle.visible) {
      const off = ss(s.near, .10, .92), form = s.still ? 1 : clamp01(verdict * 1.06 - .05);
      const beat = 2.1 + off * 2.2, ph = t * beat, amp = .50 + .75 * (1 - ss(form, .55, 1)) + off * .6;
      eU.uForm.value = form; eU.uFlap.value = Math.sin(ph) * amp * idle + .10; eU.uLag.value = Math.sin(ph - 1.15) * amp * idle;
      /* Up and away along the road everything else came in on. */
      eagle.position.set(-.02 + off * 2.6 + mx * -.05 * idle, 1.80 + Math.sin(ph + 1.4) * .035 * idle + off * 2.5, -.55 - off * .4);
      eagle.rotation.set(-.06 - off * .25, .10 + mx * .10 * idle - off * .55, -.02 - off * .28);
      eagle.scale.setScalar(.92 - off * .28);
      eU.uFade.value = 1 - ss(off, .55, 1);
      eagle.updateMatrixWorld(true);
      eU.uSrc.value.copy(mouth); eagle.worldToLocal(eU.uSrc.value);
    }
    /* --- where the words go --- */
    const top = toScreen(_s.set(hat.position.x, hat.position.y + .2, hat.position.z));
    out.hat.x = top.x; out.hat.y = top.y; out.hat.r = .36 * s.ws * PPM;
  }
  const clamp = (v, m) => (v < -m ? -m : v > m ? m : v);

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
     The lines are in the markup. This says which one is up, and keeps it
     beside the hat.
     --------------------------------------------------------------------- */
  const says = sec.querySelector('.lw-says'), btn = sec.querySelector('.lw-hat-btn');
  const lines = Object.fromEntries([...says.querySelectorAll('[data-say]')].map(e => [e.dataset.say, e]));
  const knotEl = Object.fromEntries([...sec.querySelectorAll('[data-knot]')].map(e => [e.dataset.knot, e]));
  let line = null, shown = '', pokes = 0, pokeT = -10;

  /* The answer, a letter at a time. background-clip: text paints the parent's
     gradient, and a child with a transform is no longer part of the parent's
     text, so each letter carries its own slice of the same gradient. The whole
     word stays behind for anyone listening rather than looking. */
  const answer = sec.querySelector('.lw-house-w[data-house="ravenclaw"]');
  const word = answer.textContent, letters = [...word].map(ch => { const i = document.createElement('i'); i.textContent = ch; return i; });
  const heard = document.createElement('span'), seen = document.createElement('span');
  heard.className = 'lw-sr'; heard.textContent = word;
  seen.setAttribute('aria-hidden', 'true'); seen.className = 'lw-letters'; seen.append(...letters);
  answer.replaceChildren(heard, seen);
  function paintLetters() {
    /* Past the last letter's own box: the italic leans out of it. */
    const w = seen.offsetWidth * 1.05; if (!w) return;
    letters.forEach(el => { el.style.backgroundSize = w + 'px 100%'; el.style.backgroundPosition = -el.offsetLeft + 'px 0'; });
  }
  paintLetters(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(paintLetters);

  /* Motion's spring, on its own clock, like the closing card's. */
  let running = [];
  function spell() {
    const M = window.Motion; running.forEach(a => a.stop()); running = [];
    if (!M || !M.animate) return;
    running = letters.map((el, i) => M.animate(el, { y: ['.7em', '0em'], rotate: [14, 0], scale: [.5, 1] },
      { type: 'spring', visualDuration: .42, bounce: .5, delay: .05 + i * .035 }));
  }

  function words(s, house, here, t) {
    const q = s.q;
    if (house !== shown) { if (house === 'ravenclaw' && here) spell(); shown = house; sec.dataset.lwHouse = house; }

    let want = null;
    if (here && Math.abs(s.near) < .3) {
      if (house !== 'none') want = house;
      else if (q > .09 && q < Q.gryffindor[0]) want = 'hello';
      else if (q >= Q.weigh[0]) {
        const e = ramp(q, Q.eat[0], Q.eat[1]);
        want = e < BITE.meme - .06 ? 'weigh' : e < BITE.click - .06 ? 'meme' : e < BITE.play - .06 ? 'click' : 'play';
      }
      /* RAVENCLAW is a shout, not a caption: it is up while the mouth is. */
      if (want === 'ravenclaw' && (s.near > .12 || (!s.still && t - shoutT > 2.6))) want = null;
      if (t - pokeT < 1.9) want = 'poke' + (1 + pokes % 3);
    }
    if (want !== line) { if (line) lines[line].removeAttribute('data-on'); if (want) lines[want].setAttribute('data-on', ''); line = want; }
    if (here) says.style.transform = `translate3d(${(out.hat.x - out.hat.r * (s.phone ? .55 : .62)).toFixed(1)}px,${(out.hat.y - out.hat.r * .1).toFixed(1)}px,0)`;

    const can = here && Math.abs(s.near) < .2 && cur.land > .95;
    if (btn.hidden === can) btn.hidden = !can;
    if (can) { const r = out.hat.r * 1.5; btn.style.cssText = `width:${r | 0}px;height:${r | 0}px;transform:translate3d(${(out.hat.x - r / 2) | 0}px,${(out.hat.y - r / 2) | 0}px,0)`; }

    /* Named on the way here. Once the hat is on, it does the naming. */
    const named = here ? ss(q, 0, .06) : 0;
    for (const k of out.knots) {
      const el = knotEl[k.id], o = k.on * (1 - named);
      if (el._o !== o) { el._o = o; el.style.opacity = o.toFixed(2); }
      if (o > 0) el.style.transform = `translate3d(${(k.x + 16).toFixed(1)}px,${k.y.toFixed(1)}px,0) translateY(-50%)`;
    }
  }

  /* Poked: it has nothing to add, and says so. */
  btn.addEventListener('click', () => {
    pokes++; pokeT = performance.now() / 1000; talkT = pokeT; talkFor = 1;
    cur.tipVX += pokes % 2 ? 1.8 : -1.8; cur.tipVZ -= .9; wake();
  });

  return { frame, size() { size(); paintLetters(); } };
}
