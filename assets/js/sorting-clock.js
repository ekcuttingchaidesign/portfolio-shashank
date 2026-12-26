/* ============================================================================
   The clock the day is run by, in the cuts of the sorting that open on one
   (`data-lw-cut`, see sorting.js).

   A tower clock with its works showing: iron numerals standing on lit glass, a
   train of wheels in front of it, two hands. It turns from nine to five on the
   scroll, and what it turns into is up to the cut.

   Everything is measured in dials: the outer ring is 1 across the radius, x is
   right, y is up and z comes toward the reader. The scene hangs it, or lays it
   down, at whatever size it needs.

   It is all bars and rings with a chamfer on them, built here. The chamfer is
   what makes it metal: the faces are nearly black, and the light runs round the
   edges.
   ========================================================================== */
import { T, lerp, ss, OVER, NOISE } from './sorting-kit.js';

const TAU = Math.PI * 2;

/* ==========================================================================
   1 · CUTTING METAL
   ====================================================================== */
function part() {
  const P = [], N = [];
  const quad = (a, b, c, d, na, nb = na, nc = na, nd = na) => { P.push(...a, ...b, ...c, ...a, ...c, ...d); N.push(...na, ...nb, ...nc, ...na, ...nc, ...nd); };
  const o = {
    /* Between two outlines with the same number of points: a rim, a ring, a hub.
       `flat` lights each edge of the outside on its own, which is what teeth are. */
    band(out, inn, z, h, ch, flat) {
      const n = out.length, top = z + h, s = Math.SQRT1_2;
      const nrm = (L, sign) => L.map((p, i) => { const a = L[i], b = L[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [dy / l * sign, -dx / l * sign]; });
      const rad = (L, sign) => L.map(p => { const l = Math.hypot(...p) || 1; return [p[0] / l * sign, p[1] / l * sign]; });
      const eo = flat ? nrm(out, 1) : rad(out, 1), ei = rad(inn, -1);
      const inset = (L, k) => L.map(p => { const l = Math.hypot(...p) || 1; return [p[0] * (1 + k / l), p[1] * (1 + k / l)]; });
      const oT = inset(out, -ch), iT = inset(inn, ch);
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, e0 = eo[i], e1 = flat ? eo[i] : eo[j], g0 = ei[i], g1 = ei[j];
        quad([...iT[i], top], [...oT[i], top], [...oT[j], top], [...iT[j], top], [0, 0, 1]);
        quad([...oT[i], top], [...out[i], top - ch], [...out[j], top - ch], [...oT[j], top], [e0[0] * s, e0[1] * s, s], [e0[0] * s, e0[1] * s, s], [e1[0] * s, e1[1] * s, s], [e1[0] * s, e1[1] * s, s]);
        quad([...out[i], top - ch], [...out[i], z], [...out[j], z], [...out[j], top - ch], [...e0, 0], [...e0, 0], [...e1, 0], [...e1, 0]);
        quad([...iT[i], top], [...iT[j], top], [...inn[j], top - ch], [...inn[i], top - ch], [g0[0] * s, g0[1] * s, s], [g1[0] * s, g1[1] * s, s], [g1[0] * s, g1[1] * s, s], [g0[0] * s, g0[1] * s, s]);
        quad([...inn[i], top - ch], [...inn[j], top - ch], [...inn[j], z], [...inn[i], z], [...g0, 0], [...g1, 0], [...g1, 0], [...g0, 0]);
      }
      return o;
    },
    /* A straight one from a to b, wa wide at one end and wb at the other. */
    bar(a, b, wa, wb, z, h, ch) {
      const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), t = [dx / l, dy / l], n = [-t[1], t[0]], top = z + h, s = Math.SQRT1_2;
      const at = (p, k, zz) => [p[0] + n[0] * k, p[1] + n[1] * k, zz];
      quad(at(a, -wa + ch, top), at(b, -wb + ch, top), at(b, wb - ch, top), at(a, wa - ch, top), [0, 0, 1]);
      for (const k of [-1, 1]) {
        const c = [n[0] * k * s, n[1] * k * s, s], w = [n[0] * k, n[1] * k, 0];
        quad(at(a, k * (wa - ch), top), at(b, k * (wb - ch), top), at(b, k * wb, top - ch), at(a, k * wa, top - ch), c);
        quad(at(a, k * wa, top - ch), at(b, k * wb, top - ch), at(b, k * wb, z), at(a, k * wa, z), w);
      }
      for (const [p, w, k] of [[a, wa, -1], [b, wb, 1]]) quad(at(p, -w, top), at(p, w, top), at(p, w, z), at(p, -w, z), [t[0] * k, t[1] * k, 0]);
      return o;
    },
    /* A blade with a ridge down it: each side takes the light by itself, and as it
       turns they trade. pts: [along, half width], from the tail to the point. */
    blade(pts, z, h) {
      for (let i = 0; i < pts.length - 1; i++) {
        const [y0, w0] = pts[i], [y1, w1] = pts[i + 1];
        for (const k of [-1, 1]) { const m = Math.hypot(h, Math.max(w0, w1)), n = [k * h / m, 0, Math.max(w0, w1) / m]; quad([0, y0, z + h], [0, y1, z + h], [k * w1, y1, z], [k * w0, y0, z], n); }
      }
      return o;
    },
    /* Everything so far, turned and moved. */
    done() {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(N), 3));
      return g;
    }
  };
  return o;
}
const circle = (r, n) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * TAU) * r, Math.sin(i / n * TAU) * r]);

/* Teeth. The wheel's pitch circle is r: two wheels whose teeth are the same size
   mesh when they stand r + r apart. */
function toothed(N, r, sub, saw) {
  const p = TAU * r / N, root = r - p * (saw ? .62 : .34), tip = r + p * (saw ? .55 : .27), L = [];
  const K = saw ? [[-.5, root], [.18, root], [.30, tip], [.38, tip]] : [[-.5, root], [-.29, root], [-.15, tip], [.15, tip], [.29, root]];
  for (let i = 0; i < N; i++) for (const [f, q] of K) { const a = (i + f) / N * TAU; L.push([Math.cos(a) * q, Math.sin(a) * q]); }
  return L;
}
const inside = (out, r) => out.map(p => { const l = Math.hypot(...p); return [p[0] / l * r, p[1] / l * r]; });

function wheel({ N, r, z, h = .045, spokes = 5, rim = .16, hub = .2, saw }) {
  const m = part(), out = toothed(N, r, 1, saw), p = TAU * r / N, ri = r - p * (saw ? .62 : .34) - r * rim, ch = Math.min(.010, p * .10), rh = Math.max(.026, r * hub);
  m.band(out, inside(out, ri), z, h, ch, true);
  m.band(circle(rh, 40), circle(rh * .36, 40), z, h * 1.5, ch * 1.2);
  for (let i = 0; i < spokes; i++) { const a = (i + .5) / spokes * TAU, c = Math.cos(a), s = Math.sin(a); m.bar([c * rh * .9, s * rh * .9], [c * (ri + .006), s * (ri + .006)], r * .075 + .006, r * .045 + .004, z, h * .8, ch); }
  return m.done();
}

/* The twelve, in strokes, standing with their feet to the middle the way they do
   on a tower. */
const ROMAN = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
const NUM_R = .795, NUM_H = .098;
function numeral(m, i, z) {
  const a = i / 12 * TAU, c = Math.cos(a), s = Math.sin(a), at = (x, y) => [x * c + (NUM_R + y) * s, -x * s + (NUM_R + y) * c];
  const W = { I: .044, V: .104, X: .104 }, txt = ROMAN[i], wide = [...txt].reduce((n, ch) => n + W[ch], 0), fat = .0135, thin = .0052, H = NUM_H, h = .03, ch_ = .0035;
  let x = -wide / 2;
  for (const g of txt) {
    const w = W[g], l = x + w / 2, k = w * .33;
    if (g === 'I') m.bar(at(l, -H), at(l, H), fat, fat, z, h, ch_);
    if (g === 'V') { m.bar(at(l - k, H), at(l, -H), fat, fat * .8, z, h, ch_); m.bar(at(l + k, H), at(l, -H), thin, thin, z, h, .002); }
    if (g === 'X') { m.bar(at(l - k, H), at(l + k, -H), fat, fat, z, h, ch_); m.bar(at(l + k, H), at(l - k, -H), thin, thin, z, h, .002); }
    x += w;
  }
  for (const y of [-H, H]) m.bar(at(-wide / 2 + .004, y), at(wide / 2 - .004, y), .0048, .0048, z, h, .002);
}

/* ==========================================================================
   2 · LIGHTING IT
   ====================================================================== */
const METAL_VERT = `
  varying vec3 vN, vP; varying vec2 vA;
  void main() {
    vec4 p = modelViewMatrix * vec4(position, 1.); vP = p.xyz; vN = normalize(normalMatrix * normal);
    vA = (modelViewMatrix * vec4(position.xy, 0., 0.)).xy; gl_Position = projectionMatrix * p;
  }`;
/* Turned on a lathe, so a flat face takes a light as two bright fans either side
   of its middle, and they stay where the light is while the wheel goes round. */
const METAL_FRAG = `
  uniform vec3 uCol, uWarm, uTone, uHot; uniform float uAmt, uShow, uGlow; varying vec3 vN, vP; varying vec2 vA;
  void main() {
    vec3 n = normalize(vN), v = normalize(-vP); if (dot(n, v) < 0.) n = -n;
    vec2 a = normalize(vA + 1e-5); float face = smoothstep(.90, .99, n.z);
    float fan = pow(abs(dot(a, normalize(vec2(-.62, .78)))), 9.), fan2 = pow(abs(dot(a, normalize(vec2(.90, .20)))), 14.);
    float kl = max(dot(n, normalize(vec3(-.62, .70, .20))), 0.), kr = max(dot(n, normalize(vec3(.88, -.10, .26))), 0.);
    float edge = 1. - face, s1 = pow(max(dot(reflect(-v, n), normalize(vec3(-.45, .62, .64))), 0.), 22.);
    vec3 c = uTone * (.30 + .42 * n.y * edge);
    c += uTone * face * (.9 * fan * mix(uCol, vec3(1.), .45) * 2.2 + 1.5 * fan2 * uWarm);
    c += edge * (mix(uCol, vec3(1.), .25) * kl * kl * .62 + uWarm * kr * kr * .34);
    c += mix(uCol, vec3(1.), .55) * s1 * .42;
    c = c * uAmt + uHot * uGlow * (.62 + .38 * face);
    gl_FragColor = vec4(c, 1.) * uShow;
  }`;

/* The glass, lit from behind by the same moon that is in the window. Behind the
   hours that have been worked it is warm. */
const GLASS_FRAG = `
  uniform vec3 uCol, uWarm; uniform float uR, uAmt, uShow, uTime, uHour, uWork, uNine, uFive, uFlash; varying vec2 vP;
  ${NOISE}
  void main() {
    float r = length(vP), aa = fwidth(r), in0 = smoothstep(uR + .010, uR - .010, r);
    float R0 = .787, seas = smoothstep(.36, .66, fbm(vP / R0 * 1.3 + 4.));
    vec3 pale = mix(uCol, vec3(1.), .42);
    vec3 c = pale * (.30 + .34 * smoothstep(R0 * .35, R0, r) - .13 * seas) + uCol * .40;
    /* thinner glass, so more of it, under the numerals */
    c *= .74 + .16 * smoothstep(.62, .80, r) * smoothstep(1., .90, r);
    float a = mod(atan(vP.x, vP.y) + 1.5708, 6.2832), w = .035 / max(r, .05);
    float done = smoothstep(-w * 2., w * 2., uHour - a) * smoothstep(-w, w * 2.5, a) * uWork * smoothstep(.42, .84, r);
    c = mix(c, uWarm * (.92 - .20 * seas) * vec3(1., .86, .80), done * .88);
    vec2 n = vP - vec2(-${NUM_R}, 0.), f = vP - ${NUM_R} * vec2(.5, -.8660);
    c += uWarm * (uNine * exp(-dot(n, n) * 26.) + uFive * exp(-dot(f, f) * 26.)) * .55;
    c *= 1. + uFlash * .30; c += pale * uFlash * .16;
    c *= uAmt; gl_FragColor = vec4(c + (h2(gl_FragCoord.xy) - .5) / 255., 1.) * in0 * uShow;
  }`;
const GLASS_VERT = `varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;

/* ==========================================================================
   3 · THE WORKS
   --------------------------------------------------------------------------
   on: the wheel this one is driven by, and at what bearing from it. Its place,
       its speed and where its teeth fall all follow from that
   ax: shares an axle with that wheel, so it turns as that does
   go: which way it leaves when the works come apart
   ====================================================================== */
const TONE = { bronze: [.235, .135, .066], dark: [.060, .062, .092], steel: [.150, .175, .250] };
const TRAIN = [
  { id: 'centre', N: 44, r: .315, z: .10, at: [0, 0], spokes: 6, tone: 'bronze', go: [.1, .9] },
  { id: 'second', N: 24, on: 'centre', dir: 28, z: .10, spokes: 5, tone: 'dark', go: [1, .5] },
  { id: 'fourth', N: 28, on: 'centre', dir: 146, z: .10, spokes: 5, tone: 'dark', go: [-1, .6] },
  { id: 'low',    N: 20, on: 'centre', dir: 248, z: .10, spokes: 4, tone: 'bronze', go: [-.5, -1] },
  { id: 'pinion', N: 14, ax: 'second', r: .088, z: .165, spokes: 0, hub: .5, tone: 'steel', go: [1, .5] },
  { id: 'third',  N: 38, on: 'pinion', dir: -72, z: .165, spokes: 5, rim: .12, tone: 'bronze', go: [1, -.7] },
  { id: 'escape', N: 16, ax: 'fourth', r: .125, z: .165, spokes: 4, saw: true, tone: 'steel', go: [-1, .6] }
];
/* And what is round it, when there is a wall for that to be on. */
const REST = [
  { id: 'great', N: 78, r: .92, at: [1.42, -.98], z: -.06, spokes: 8, rim: .09, tone: 'dark', go: [1, -.7], rate: -.35 },
  { id: 'upper', N: 40, on: 'great', dir: 99, z: -.06, spokes: 6, rim: .12, tone: 'bronze', go: [1, .6] }
];

export function buildClock({ works = true, col, warm }) {
  const g = new T.Group(), time = { value: 0 }, all = [], amt = { value: 1 };
  const metal = (geo, tone, order, extra = {}) => {
    const m = new T.Mesh(geo, new T.ShaderMaterial({ vertexShader: METAL_VERT, fragmentShader: METAL_FRAG, side: T.DoubleSide, ...OVER, transparent: false, depthWrite: true,
      uniforms: { uCol: col, uWarm: warm, uAmt: amt, uTone: { value: new T.Color(...TONE[tone]) }, uHot: { value: new T.Color(1, .36, .13) }, uShow: { value: 1 }, uGlow: { value: 0 }, ...extra } }));
    m.renderOrder = order; m.frustumCulled = false; g.add(m); all.push(m); return m;
  };

  const glass = new T.Mesh(new T.PlaneGeometry(2.1, 2.1), new T.ShaderMaterial({ vertexShader: GLASS_VERT, fragmentShader: GLASS_FRAG, ...OVER, transparent: false, depthWrite: true,
    uniforms: { uCol: col, uWarm: warm, uR: { value: .985 }, uAmt: { value: 1 }, uShow: { value: 1 }, uTime: time, uHour: { value: 0 }, uWork: { value: 1 }, uNine: { value: 1 }, uFive: { value: 0 }, uFlash: { value: 0 } } }));
  glass.renderOrder = -5.9; g.add(glass);

  /* --- wheels --- */
  const by = {}, wheels = [];
  for (const d of works ? [...REST, ...TRAIN] : TRAIN) {
    const up = by[d.on || d.ax], w = { ...d };
    if (d.on) { w.r = up.r * d.N / up.N; const a = d.dir * Math.PI / 180; w.at = [up.at[0] + Math.cos(a) * (up.r + w.r), up.at[1] + Math.sin(a) * (up.r + w.r)]; w.phi = a; }
    if (d.ax) w.at = up.at;
    w.up = up; w.m = metal(wheel(w), d.tone, w.z < 0 ? -5.95 : -5.5); w.m.position.set(w.at[0], w.at[1], 0);
    by[d.id] = w; wheels.push(w);
  }
  /* The part that ticks: it lets one tooth of the escape wheel by, and then the
     next, whether or not anybody is scrolling. */
  const an = part(), e = by.escape, reach = e.r * 1.02;
  for (const k of [-1, 1]) { an.bar([0, 0], [k * reach * .92, -reach * .62], .013, .010, .165, .04, .003); an.bar([k * reach * .92, -reach * .60], [k * reach * .74, -reach * .98], .011, .006, .165, .04, .003); }
  an.bar([0, 0], [0, .115], .008, .005, .165, .035, .002); an.band(circle(.022, 24), circle(.008, 24), .165, .055, .004);
  const anchor = metal(an.done(), 'steel', -5.5); anchor.position.set(e.at[0], e.at[1] + e.r * 1.62, 0);
  wheels.push({ m: anchor, at: [anchor.position.x, anchor.position.y], go: [-.9, .9], z: .165 });

  /* --- the dial --- */
  const d = part(), Z = .215;
  d.band(circle(1, 180), circle(.968, 180), -.02, Z + .06, .010); d.band(circle(.690, 160), circle(.676, 160), Z, .03, .004); d.band(circle(.914, 160), circle(.905, 160), Z, .03, .003);
  for (let i = 0; i < 60; i++) { const a = i / 60 * TAU, s = Math.sin(a), c = Math.cos(a), five = i % 5 === 0; d.bar([s * .912, c * .912], [s * .970, c * .970], five ? .0085 : .0030, five ? .0085 : .0030, Z, .03, five ? .003 : .001); }
  for (let i = 0; i < 12; i++) if (i !== 9 && i !== 5) numeral(d, i, Z);
  const dial = metal(d.done(), 'dark', -5.4);
  const hour = i => { const m = part(); numeral(m, i, Z); return metal(m.done(), 'dark', -5.4); };
  const nine = hour(9), five = hour(5);

  /* --- the hands --- */
  const hh = metal(part().blade([[-.13, .012], [-.03, .026], [.30, .058], [.60, .0]], Z + .05, .030).done(), 'steel', -5.3);
  const mh = metal(part().blade([[-.17, .010], [0, .020], [.10, .026], [.885, .0]], Z + .09, .022).done(), 'steel', -5.2);
  const cap = metal(part().band(circle(.046, 48), circle(.014, 48), Z + .05, .085, .010).done(), 'bronze', -5.1);

  /* hrs  9 to 17
     apart 0 to 1: the works letting go of each other
     iron  how much of the dial is there, and hands: how much of them are  */
  function pose({ hrs, t, light = 1, apart = 0, iron = 1, hands = 1, lamp = 1, r = .985, shown = 1, pane = 1, work = 1, strike = 0, still }) {
    time.value = t; amt.value = light;
    const h = hrs - 9, turn = h * TAU, beat = still ? 0 : t * 1.05, tick = Math.floor(beat) + ss(beat % 1, 0, .16);
    for (const w of wheels) {
      if (w.N) {
        if (w.up && w.on) { const u = w.up; w.a = w.phi + Math.PI - TAU / w.N * (.5 - (w.phi - u.a) * u.N / TAU); }
        else if (w.saw) w.a = w.up.a * .5 - tick * TAU / w.N * .5;
        else if (w.up) w.a = w.up.a;
        else w.a = -turn * (w.rate || .32) - (still ? 0 : t * .02) - apart * 1.6 * Math.sign(w.at[0] || 1);
        w.m.rotation.z = w.a;
      } else w.m.rotation.z = (tick % 2 < 1 ? 1 : -1) * lerp(.10, -.10, ss(beat % 1, 0, .16)) * (still ? 0 : 1);
      const k = apart * apart * (3 - 2 * apart), l = Math.hypot(...w.go);
      w.m.position.set(w.at[0] + w.go[0] / l * k * 1.5, w.at[1] + w.go[1] / l * k * 1.5, k * w.z * 1.4);
      w.m.material.uniforms.uShow.value = shown * (1 - ss(apart, .30, .95)); w.m.visible = w.m.material.uniforms.uShow.value > .004;
    }
    hh.rotation.z = -hrs / 12 * TAU; mh.rotation.z = -turn;
    for (const m of [hh, mh, cap]) { m.material.uniforms.uShow.value = shown * hands; m.visible = shown * hands > .004; }
    for (const m of [dial, nine, five]) { m.material.uniforms.uShow.value = shown * iron; m.visible = shown * iron > .004; }
    const at9 = 1 - ss(h, .3, 2.2), at5 = ss(h, 6.4, 8);
    nine.material.uniforms.uGlow.value = lerp(.34, 1, at9) * light; five.material.uniforms.uGlow.value = (lerp(.34, 1, at5) + strike * .8) * light;
    const u = glass.material.uniforms; u.uHour.value = h / 12 * TAU; u.uWork.value = work; u.uNine.value = at9 * work; u.uFive.value = at5 * work; u.uFlash.value = strike; u.uAmt.value = lamp; u.uR.value = r; u.uShow.value = shown * pane; glass.visible = shown * pane > .004;
  }
  return { g, pose, hh, all, glass };
}
export const DAY_R = .941;      // where the thread lies on it, between the numerals and the rim
