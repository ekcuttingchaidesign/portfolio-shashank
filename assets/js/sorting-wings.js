/* ============================================================================
   The wings.

   Feathers, not lines: each is one solid vane with a shaft, an edge that takes
   the light and a body that hides whatever is behind it. That last is what keeps
   a wing with a hundred feathers in it readable. Only the edges are drawn, and
   every edge you can see is on top.

   The same wing does three jobs. At his back it is midnight blue and its owner is
   out of sight. It then closes round him, and what opens on the other side is a
   Patronus: the same feathers with the blue gone out of them.

   A wing lives flat, in its own plane, as an arm of three bones with feathers
   hung along it. Everything in the round (the cup of a wing beat, the way it
   wraps him) is that plane being rolled round an upright cylinder, `uCurl` being
   one over the cylinder's radius.
   ========================================================================== */
import { T, lerp, ramp, smooth, follow, OVER, GLOW, seeded } from './sorting-kit.js';

const D = Math.PI / 180;
/* Along the arm, 0 at the shoulder and 1 at the tip of the hand, the elbow and
   the wrist are at: */
const ELBOW = .30, WRIST = .68;

/* The lie of the main feathers, as functions of where on the arm they hang.
   Coverts lie the same way as the feather they cover, so they read it too. */
const spread = a => a < ELBOW ? lerp(-100, -92, a / ELBOW) : a < WRIST ? lerp(-92, -52, smooth((a - ELBOW) / (WRIST - ELBOW))) : lerp(-52, 50, Math.pow((a - WRIST) / (1 - WRIST), 1.10));
const reach = a => a < ELBOW ? lerp(.44, .66, a / ELBOW) : a < WRIST ? lerp(.66, .98, (a - ELBOW) / (WRIST - ELBOW)) : lerp(.98, 1.30, Math.sin(Math.PI * .62 * (a - WRIST) / (1 - WRIST)));
const folded = a => -97 + 9 * a;
/* Shut in front of him: everything hangs, like the two halves of a curtain. */
const closed = a => -93 + 16 * a * a;

function plumage(lite) {
  const rnd = seeded(11), F = [];
  /* row: 0 flight, 1 to 3 the coverts, 4 the ones that lie along the arm and
     make its edge. Drawn in this order, and within a row from the tip inwards, so
     each shows its own leading edge. */
  const row = (n, k, len, wid, r, from = 0, to = 1, lift = 0) => {
    for (let i = 0; i < n; i++) { const a = lerp(to, from, n > 1 ? i / (n - 1) : 0); F.push({ a, len, wid, row: r, lift, seed: rnd(), bend: k }); }
  };
  if (lite) {
    row(8, -.17, 1, .122, 0, WRIST + .02, 1); row(9, .10, 1, .100, 0, .04, WRIST - .03);
    row(11, .04, .46, .064, 1, .03, .96, .012); row(9, .02, .24, .056, 3, .02, .90, .03); row(20, 0, .19, .046, 4, 0, .985, .045);
    return F;
  }
  row(11, -.17, 1, .112, 0, WRIST + .01, 1); row(15, .10, 1, .084, 0, .03, WRIST - .022);
  row(27, .04, .50, .049, 1, .02, .985, .010); row(25, .03, .305, .046, 2, .015, .955, .024);
  row(24, .02, .185, .040, 3, .01, .93, .040); row(24, 0, .165, .046, 4, 0, .985, .060);
  return F;
}

const VERT = `
  attribute vec4 aA;                  // root x, root y, angle, length
  attribute vec4 aB;                  // half width, bend, row, seed
  attribute vec4 aC;                  // side, where on the arm, stacking, fade
  uniform float uCurl, uTime, uFlex, uWide;
  varying vec2 vF; varying vec4 vB; varying vec4 vC; varying float vZ, vTurn, vLen, vWid;
  void main() {
    float u = position.x, v = position.y, main_ = 1. - step(.5, aB.z), hand = main_ * smoothstep(${WRIST.toFixed(2)}, ${(WRIST + .12).toFixed(2)}, aC.y);
    float bend = aB.y + uFlex * (.25 + .75 * aC.y) * main_ + .02 * sin(uTime * 1.3 + aB.w * 40.) * main_;
    float am = aA.z + bend * u * u * .3333, ad = aA.z + bend * u * u;
    vec2 c = aA.xy + aA.w * u * vec2(cos(am), sin(am)), n = vec2(-sin(ad), cos(ad));
    /* A vane: out of the quill quickly, even for most of its length, and round
       at the end. The outer ones are cut in halfway, which is what gives a big
       bird fingers. */
    float h = smoothstep(-.02, .16, u) * mix(.74, 1., smoothstep(0., .55, u)) * sqrt(max(0., 1. - pow(u, mix(3.2, 6.5, main_))));
    h *= mix(1., mix(1., .68, smoothstep(.42, .64, u)), hand);
    h *= mix(uWide, 1., step(3.5, aB.z)); vec2 p = c + n * h * aB.x * (v > 0. ? v * mix(1., .58, main_) : v);
    float k = uCurl, th = p.x * k, z = 0., x = p.x;
    if (abs(k) > 1e-3) { x = sin(th) / k; z = (1. - cos(th)) / k; }
    vec3 P = vec3(aC.x * x, p.y, z + aC.z * cos(th)); P.x += aC.x * -aC.z * sin(th);
    vec4 w = modelMatrix * vec4(P, 1.);
    vF = vec2(u, v); vB = aB; vC = aC; vZ = w.z; vTurn = th; vLen = aA.w; vWid = h * aB.x;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

const FRAG = `
  uniform vec3 uCol, uWarm; uniform float uFade, uGhost, uSoft, uLight, uTime, uCut, uSide, uShine, uNight;
  varying vec2 vF; varying vec4 vB; varying vec4 vC; varying float vZ, vTurn, vLen, vWid;
  void main() {
    /* Drawn twice when it is round him: once behind, once in front. */
    if (uSide * (vZ - uCut) < 0.) discard;
    float u = vF.x, v = vF.y, a1 = fwidth(v), aa = min(a1, .5), row = vB.z, main_ = 1. - step(.5, row);
    float e = 1. - abs(v), al = smoothstep(0., aa * 1.4 + uSoft, e) * smoothstep(0., .02 + uSoft * .4, 1. - u);
    float lead = 1. - v, k = clamp(vWid * 14., .0, 1.);
    vec3 pale = mix(uCol, vec3(1.), .46), silver = vec3(.66, .84, 1.);
    /* what it is where nothing lights it: a raven's black, which is a blue */
    vec3 c = mix(vec3(.006, .009, .026), vec3(.012, .024, .082), smoothstep(.1, 1., u) * main_ + (1. - main_) * .35);
    /* light coming through it from behind, most where it is thinnest */
    float thin = pow(u, 1.9) * (.25 + .75 * smoothstep(-.1, 1., abs(v)));
    c += uCol * thin * mix(.08, .20, main_) * uLight;
    /* and along it: a sheen that slides over the wing as it moves */
    float sheen = exp(-pow((vC.y * 2.4 + u * .9 - fract(uTime * .045) * 5. + 1. + vTurn * .5) * 1.5, 2.));
    c += uCol * sheen * (.01 + .39 * uShine) * (.4 + .6 * smoothstep(-1., 1., v)) * uLight;
    float run = (u * vLen - abs(v) * vWid * 1.25) * 330., barb = sin(run), fine = smoothstep(1.3, .3, fwidth(run));
    c *= 1. + .38 * barb * fine;
    /* where the barbs have come unhooked, a few to a feather, from the edge in */
    float part_ = abs(fract(run * .0113 + vB.w * 7.) - .5) / max(fwidth(run * .0113), 1e-4), split = (1. - smoothstep(.6, 1.8, part_)) * smoothstep(.35, .95, abs(v)) * main_ * smoothstep(.2, .4, u);
    c *= 1. - .75 * split;
    /* under the row above */
    c *= mix(1., smoothstep(mix(.16, .10, row / 3.), mix(.62, .72, step(.5, row)), u), .72 * (1. - step(3.5, row)));
    /* the shaft, and the two edges. The leading one is the drawing */
    float w = .030 + aa * .8 + uSoft * .5, soft = 1. - .5 * smoothstep(0., .5, uSoft);
    float shaft = exp(-pow((v - .06) / (w * mix(1.1, .7, u)), 2.)) * smoothstep(1., .55, u) * main_;
    float edge = exp(-max(lead - aa * .5, 0.) / (.034 + aa * .9 + uSoft * .55)), trail = exp(-max(2. - lead - aa * .5, 0.) / (.045 + aa * .8 + uSoft * .4));
    float tip = exp(-max(1. - u, 0.) * vLen / .012) * (1. - main_ * .6);
    float key = mix(.35, 1., smoothstep(.05, .55, u));
    vec3 rim = mix(pale, uWarm * 1.05, clamp(.10 + .70 * smoothstep(.6, 3., row) + .16 * vC.x, 0., 1.));
    c += (rim * edge * key * mix(.66, 1.15, main_) + pale * trail * .30 * key + rim * tip * .50 + pale * shaft * .34) * uLight * soft * k;
    /* a Patronus: no blue, no black, only what the light was doing */
    float shine = edge * key * .85 + trail * .22 + tip * .5 + shaft * .30 + thin * .16 + sheen * .30 + .035;
    c = mix(c, silver * shine * soft + vec3(.05, .11, .28) * .55, uGhost);
    c = mix(c, uNight * vec3(.012, .022, .070) + c * .25, uNight);
    float cover = al * mix(1., .46, uGhost);
    gl_FragColor = vec4(c * al, cover) * uFade * vC.w;
  }`;

/* The bird between them, for when there is one. A shape rather than a mesh: it
   is a hand high. */
const BODY_VERT = `varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const BODY_FRAG = `
  uniform float uFade, uTime, uSoft; varying vec2 vP;
  float sm(float a, float b, float k) { float h = clamp(.5 + .5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }
  float el(vec2 p, vec2 r) { float k = length(p / r); return (k - 1.) * min(r.x, r.y); }
  void main() {
    vec2 p = vP;
    /* a deep chest that narrows to the tail, and a small flat head set well into it */
    float body = el(vec2(p.x / mix(.42, 1., smoothstep(-.48, .02, p.y)), p.y + .07), vec2(.158, .40)) * .8;
    float head = el(p - vec2(-.022, .325), vec2(.092, .076));
    /* the beak, hooked, looking to its right */
    vec2 b = p - vec2(-.108, .322); float beak = max(el(b - vec2(-.014, -.014), vec2(.078, .046)), -(length(b - vec2(-.040, -.100)) - .066));
    float d = min(sm(body, head, .085), beak), aa = fwidth(p.x), in0 = smoothstep(aa + uSoft * .08, -aa - uSoft * .08, d);
    float rim = exp(-abs(d + .008) / (.009 + aa * .7 + uSoft * .05)), breast = smoothstep(.24, .02, p.y);
    /* scales: the small feathers of the chest, each over the one below */
    vec2 g = vec2(p.x / .046, p.y / .036); float odd = mod(floor(g.y), 2.); g.x += odd * .5; vec2 f = vec2(fract(g.x) - .5, fract(g.y));
    float scale = smoothstep(.16 + aa * 12., .0, abs(length(vec2(f.x, f.y * .9 - .62)) - .5)) * step(f.y, .62) * smoothstep(.02, .0, aa - .008);
    float eye = smoothstep(.010 + aa, .006, length(p - vec2(-.062, .335))) * step(p.y, .338 + (p.x + .062) * .35), k = 1. - smoothstep(.1, .5, uSoft);
    vec3 c = vec3(.66, .84, 1.) * (rim * .62 + .08 + .26 * scale * breast * k + .20 * smoothstep(.10, -.15, p.x) + .10 * smoothstep(-.1, .4, p.y)) + vec3(1.) * eye * k;
    gl_FragColor = vec4(c * in0 + vec3(.20, .36, .9) * exp(-max(d, 0.) / .06) * .22 * (1. - in0), in0 * .55) * uFade * (1. - .6 * smoothstep(.1, .5, uSoft));
  }`;

export function buildWings({ lite = false, ghost = false } = {}) {
  const F = plumage(lite), g = new T.Group();
  if (ghost) for (let i = 4; i >= 0; i--) F.unshift({ a: 0, tail: i / 4, len: .52 - .05 * i / 4, wid: .062, row: 0, lift: -.02, seed: i * .21, bend: 0 });
  const n = F.length * 2;
  const geo = new T.InstancedBufferGeometry(), SEG = lite ? 12 : 18, P = [], I = [];
  /* Five across, so the shaft is a real fold and the edges stay straight. */
  const V = [-1, -.5, 0, .5, 1];
  for (let i = 0; i <= SEG; i++) for (const v of V) P.push(1 - Math.pow(1 - i / SEG, 1.35), v, 0);
  for (let i = 0; i < SEG; i++) for (let j = 0; j < 4; j++) { const a = i * 5 + j; I.push(a, a + 1, a + 5, a + 5, a + 1, a + 6); }
  geo.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); geo.setIndex(I);
  const A = new Float32Array(n * 4), B = new Float32Array(n * 4), C = new Float32Array(n * 4);
  const aA = new T.InstancedBufferAttribute(A, 4), aC = new T.InstancedBufferAttribute(C, 4);
  geo.setAttribute('aA', aA); geo.setAttribute('aB', new T.InstancedBufferAttribute(B, 4)); geo.setAttribute('aC', aC); geo.instanceCount = n;
  F.forEach((f, i) => { for (let s = 0; s < 2; s++) { const j = i * 2 + s; B.set([f.wid, f.bend, f.row, f.seed], j * 4); C.set([s ? 1 : -1, f.a, f.lift, 1], j * 4); } f.ang = [null, null]; });

  const u = { uCol: { value: new T.Color(.2, .42, 1) }, uWarm: { value: new T.Color(1, .6, .28) }, uCurl: { value: 0 }, uTime: { value: 0 }, uFlex: { value: 0 }, uFade: { value: 1 }, uGhost: { value: ghost ? 1 : 0 },
    uSoft: { value: 0 }, uLight: { value: 1 }, uShine: { value: 0 }, uNight: { value: 0 }, uCut: { value: 1e3 }, uWide: { value: 1 } };
  const mk = side => { const m = new T.Mesh(geo, new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...u, uSide: { value: side } }, side: T.DoubleSide, ...OVER })); m.frustumCulled = false; g.add(m); return m; };
  const back = mk(-1), front = mk(1); front.visible = false;
  let body = null;
  if (ghost) {
    body = new T.Mesh(new T.PlaneGeometry(1, 1.4), new T.ShaderMaterial({ vertexShader: BODY_VERT, fragmentShader: BODY_FRAG, uniforms: { uFade: u.uFade, uTime: u.uTime, uSoft: u.uSoft }, side: T.DoubleSide, ...OVER }));
    body.position.z = .05; g.add(body);
  }

  /* The arm. Three bones, folded in a Z behind him and opened from the shoulder
     out, each a little after the last. */
  const J = [[0, 0], [0, 0], [0, 0], [0, 0]], LEN = [.40, .52, .40];
  function bones(open, raise, wrap) {
    const k = i => smooth(ramp(open, i * .13, .66 + i * .17)), hang = [-112, 84, -99], lie = [lerp(47, 20, wrap), lerp(10, 2, wrap), lerp(30, -2, wrap)];
    let x = .085, y = 0; J[0][0] = x; J[0][1] = y;
    for (let i = 0; i < 3; i++) { const a = (lerp(hang[i], lie[i], k(i)) + raise * (12 + i * 9) * (1 - wrap)) * D, L = LEN[i] * lerp(.62, 1, k(i)) * (1 + .75 * wrap); J[i + 1][0] = x += Math.cos(a) * L; J[i + 1][1] = y += Math.sin(a) * L; }
  }
  /* A soft line through the four joints, so the elbow is a bend and not a corner. */
  const _p = [0, 0];
  function onArm(a) {
    const f = a < ELBOW ? a / ELBOW : a < WRIST ? 1 + (a - ELBOW) / (WRIST - ELBOW) : 2 + (a - WRIST) / (1 - WRIST), i = Math.min(2, f | 0), t = f - i;
    const p0 = J[Math.max(0, i - 1)], p1 = J[i], p2 = J[i + 1], p3 = J[Math.min(3, i + 2)];
    for (let k = 0; k < 2; k++) _p[k] = .5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t * t * t);
    return _p;
  }

  /* open: 0 folded, 1 spread. raise: the arms up from there, or down.
     wrap: hung, and the arm let out, for closing round something. long: and how much
     longer its feathers are by then, a tall window needing more. fan and drop: the tail. */
  function pose({ open, raise = 0, wrap = 0, long = 0, fan = 1, drop = 0, dt, still }) {
    u.uWide.value = 1 + .55 * wrap;                    // a longer arm is not to show gaps
    bones(open, raise, wrap);
    for (let i = 0; i < F.length; i++) {
      const f = F[i];
      if (f.tail !== undefined) {
        for (let s = 0; s < 2; s++) { const j = (i * 2 + s) * 4; A[j] = .012 + f.tail * .030; A[j + 1] = -.32 + drop; A[j + 2] = (-90 + (2 + f.tail * 26) * fan) * D; A[j + 3] = f.len; }
        continue;
      }
      let along = 0;
      if (f.row === 4) { const q = onArm(Math.min(1, f.a + .03)), x = q[0], y = q[1], r = onArm(Math.max(0, f.a - .03)); along = Math.atan2(y - r[1], x - r[0]) / D; }
      const p = onArm(f.a), k = smooth(ramp(open, .10 + .34 * f.a, .62 + .38 * f.a));
      const to = f.row === 4 ? along - 13 : lerp(lerp(folded(f.a), spread(f.a), k) + raise * (10 + 26 * f.a), closed(f.a), wrap) + (f.seed - .5) * (f.row ? 5 : 2.2);
      /* The tip of a wing is late for everything. */
      f.now = still || f.now === undefined ? to : follow(f.now, to, lerp(20, 7.5, f.a), dt);
      const len = f.len * (f.row === 4 ? 1 + .45 * wrap : reach(f.a) * (1 + long * wrap)) * lerp(.55, 1, k) * (1 + (f.seed - .5) * .06);
      for (let s = 0; s < 2; s++) { const j = (i * 2 + s) * 4; A[j] = p[0]; A[j + 1] = p[1]; A[j + 2] = f.now * D; A[j + 3] = len; }
    }
    aA.needsUpdate = true;
  }
  return { g, u, back, front, body, pose };
}

/* What comes off it: motes, and behind them a mist. Points round a bird, or round
   a pair of wings, each living its own short life and drifting. */
const DUST_VERT = `
  attribute vec4 aMeta; uniform float uTime, uPx, uFade, uBig; uniform vec3 uDrift; varying float vA, vT;
  void main() {
    float life = fract(uTime * (.06 + .09 * aMeta.x) + aMeta.y), a = aMeta.z * 6.2832;
    vec3 p = position + uDrift * life * (.5 + aMeta.x) + vec3(sin(a + uTime * .6), .5 + .5 * cos(a), cos(a * 1.7)) * life * .30;
    vA = sin(3.1416 * life) * (.5 + .5 * sin(uTime * 3. + aMeta.w * 60.)) * uFade; vT = step(.74, aMeta.w);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); gl_PointSize = mix(1.6 + 4.4 * aMeta.w, 46. + 90. * aMeta.w, uBig) * uPx;
  }`;
const DUST_FRAG = `
  uniform float uBig; varying float vA, vT;
  void main() { float r = length(gl_PointCoord * 2. - 1.); if (r > 1.) discard;
    vec3 c = mix(mix(vec3(.55, .76, 1.), vec3(1., .70, .40), vT) * pow(1. - r, 2.) * 1.3, vec3(.18, .34, .82) * pow(1. - r, 2.2) * .14, uBig);
    gl_FragColor = vec4(c * max(vA, 0.), 0.); }`;
export function buildDust(n, big, place) {
  const rnd = seeded(big ? 5 : 3), P = new Float32Array(n * 3), M = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { P.set(place(rnd), i * 3); M.set([rnd(), rnd(), rnd(), rnd()], i * 4); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('aMeta', new T.BufferAttribute(M, 4));
  const u = { uTime: { value: 0 }, uPx: { value: 1 }, uFade: { value: 0 }, uBig: { value: big ? 1 : 0 }, uDrift: { value: new T.Vector3() } };
  const m = new T.Points(g, new T.ShaderMaterial({ vertexShader: DUST_VERT, fragmentShader: DUST_FRAG, uniforms: u, ...GLOW })); m.frustumCulled = false;
  return { m, u };
}
