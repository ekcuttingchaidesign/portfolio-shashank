/* ============================================================================
   The clock the day is run by, in the cuts of the sorting that open on one
   (`data-lw-cut`, see sorting.js).

   Black and bronze, with its works showing. It turns from nine to five on the
   scroll, and what it turns into is up to the cut.

   Everything is measured in dials: the case is 1 across the radius, x is right,
   y is up and z comes toward the reader. The scene hangs it, or lays it down, at
   whatever size it needs.

   Nothing on it glows. It is made of things that reflect, and what they reflect
   is a dark studio with four lamps in it (`studio` below), which is how a watch
   is photographed: black metal is only ever as good as the edge of the light in
   it. The big one is the day. It starts where the desk lamp was, low on the
   right, goes over the top, and is low and orange on the left by five.

   Three things make that hold up close:
     the edges are round, so there is always some of one facing a lamp
     the flat parts are brushed, and a brushed face smears a lamp across itself
     the parts shade each other. The clock is looked at from the front, so it is
     a relief: once a frame its heights are drawn into a small picture, and every
     part looks up in that what stands between it and the light
   ========================================================================== */
import { T, clamp01, lerp, ss, OVER, GLOW, NOISE } from './sorting-kit.js';

const TAU = Math.PI * 2, DEG = Math.PI / 180;

/* ==========================================================================
   1 · METALS
   --------------------------------------------------------------------------
   c: the colour it reflects straight on. r: roughness.
   k: how it is finished. 0 polished; 1 brushed out from the middle, like a sun;
      2 turned on a lathe; 3 brushed one way, `d` being across the scratches;
      4 the same as 1 under lacquer; 5 a jewel; 6 the shutter at the back
   s: how far that smears what is in it
   ====================================================================== */
const BRONZE = [.94, .60, .33], STEEL = [.60, .57, .55], BLACK = [.105, .100, .104];
const M = {
  bronze: { c: BRONZE, r: .17, k: 0 }, bronzeTurned: { c: [.80, .49, .26], r: .26, k: 2, s: 1.9 }, bronzeSun: { c: [.80, .50, .27], r: .26, k: 1, s: 1.9 },
  bronzeSatin: { c: [.80, .49, .26], r: .30, k: 3, s: .60, d: [1, 0] },
  steel: { c: STEEL, r: .16, k: 0 }, steelTurned: { c: [.46, .44, .43], r: .26, k: 2, s: 1.9 }, steelSun: { c: [.46, .44, .43], r: .26, k: 1, s: 1.9 },
  black: { c: BLACK, r: .20, k: 0 }, blackTurned: { c: BLACK, r: .24, k: 2, s: .70 }, blackSatin: { c: [.13, .124, .126], r: .28, k: 3, s: 1.7, d: [1, 0] },
  case: { c: [.085, .082, .088], r: .10, k: 0 }, dial: { c: [.130, .120, .118], r: .27, k: 4, s: 1.9 }, night: { c: [.016, .017, .022], r: .20, k: 4, s: 1.2 },
  jewel: { c: [.40, .008, .024], r: .06, k: 5 }, slot: { c: [.01, .01, .01], r: .5, k: 0 }, shutter: { c: [.10, .096, .10], r: .28, k: 6, s: .5 }
};

/* ==========================================================================
   2 · CUTTING IT
   ====================================================================== */
const circle = (r, n, x = 0, y = 0) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * TAU) * r, y + Math.sin(i / n * TAU) * r]);
const ROUND = 3;                    // steps in a rounded edge
const BALL = (g => { g.computeBoundingSphere(); return g.boundingSphere; })(new T.PlaneGeometry(1.5, 1.5));

function forge() {
  /* Written straight into what the card will be handed: there is a third of a
     million of these numbers, and the page is waiting. */
  let cap = 4096, count = 0, P = new Float32Array(cap * 3), N = new Int16Array(cap * 3), S = new Int8Array(cap * 4), C = new Uint8Array(cap * 4);
  const I = []; let m = M.black, ox = 0, oy = 0;
  const more = () => { cap *= 2; [P, N, S, C] = [P, N, S, C].map(A => { const B = new A.constructor(A.length * 2); B.set(A); return B; }); };
  const put = (p, n) => {
    if (count === cap) more();
    const i3 = count * 3, i4 = count * 4;
    P[i3] = p[0]; P[i3 + 1] = p[1]; P[i3 + 2] = p[2];
    for (let k = 0; k < 3; k++) N[i3 + k] = Math.round(clamp(n[k]) * 32767);
    let a = 0, b = 0;
    if (m.k) { const x = p[0] - ox, y = p[1] - oy, l = Math.hypot(x, y) || 1, s = m.s || 0;
      if (m.k === 1 || m.k === 4) { a = -y / l * s; b = x / l * s; } else if (m.k === 2) { a = x / l * s; b = y / l * s; } else if (m.d) { a = m.d[0] * s; b = m.d[1] * s; } }
    S[i4] = Math.round(clamp(a / 2) * 127); S[i4 + 1] = Math.round(clamp(b / 2) * 127); S[i4 + 2] = 0; S[i4 + 3] = Math.round(m.k / 8 * 127);
    const q = m.q || (m.q = [...m.c, m.r].map(v => Math.round(Math.sqrt(clamp01(v)) * 255))); C[i4] = q[0]; C[i4 + 1] = q[1]; C[i4 + 2] = q[2]; C[i4 + 3] = q[3];
    return count++;
  };
  const quad = (a, b, c, d, na, nb = na, nc = na, nd = na) => { const i = put(a, na); put(b, nb); put(c, nc); put(d, nd); I.push(i, i + 1, i + 2, i, i + 2, i + 3); };
  const tri = (a, b, c, n) => { I.push(put(a, n), put(b, n), put(c, n)); };

  /* What an outline needs to be drawn smaller all round by the same amount, and
     which way each of its edges faces. Anticlockwise, facing out. */
  function edges(L, sign, flat) {
    const n = L.length, en = L.map((p, i) => { const b = L[(i + 1) % n], dx = b[0] - p[0], dy = b[1] - p[1], l = Math.hypot(dx, dy) || 1; return [dy / l * sign, -dx / l * sign]; });
    const mi = L.map((p, i) => { const a = en[(i + n - 1) % n], b = en[i], k = 1 / Math.max(.45, 1 + a[0] * b[0] + a[1] * b[1]); return [(a[0] + b[0]) * k, (a[1] + b[1]) * k]; });
    const sm = mi.map(v => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l]; });
    return { mi, a: i => flat ? en[i] : sm[i], b: i => flat ? en[i] : sm[(i + 1) % n] };
  }
  function lip(L, E, z, top, bev, side, edge) {
    const n = L.length, at = (i, k) => { const c = Math.cos(k / ROUND * Math.PI / 2), s = Math.sin(k / ROUND * Math.PI / 2), q = bev * (1 - c); return [L[i][0] - E.mi[i][0] * q, L[i][1] - E.mi[i][1] * q, top - bev + bev * s]; };
    const no = (v, k) => { const c = Math.cos(k / ROUND * Math.PI / 2), s = Math.sin(k / ROUND * Math.PI / 2); return [v[0] * c, v[1] * c, s]; };
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = E.a(i), b = E.b(i);
      m = side; quad([...L[i], z], [...L[j], z], at(j, 0), at(i, 0), [...a, 0], [...b, 0], [...b, 0], [...a, 0]);
      m = edge; for (let k = 0; k < ROUND; k++) quad(at(i, k), at(j, k), at(j, k + 1), at(i, k + 1), no(a, k), no(b, k), no(b, k + 1), no(a, k + 1));
    }
  }
  const o = {
    from(x, y) { ox = x; oy = y; return o; },
    /* A plate of any outline you can see all of from its middle, with a rounded
       edge. With `inn`, the same number of points further in, it has a hole, and `hid`
       is for one nobody can see the inside of. */
    plate(out, { inn, z = 0, h, bev = .006, top, edge, side = edge, flat, flatIn, mid, hid }) {
      const zt = z + h, E = edges(out, 1, flat); lip(out, E, z, zt, bev, side, edge);
      const oT = out.map((p, i) => [p[0] - E.mi[i][0] * bev, p[1] - E.mi[i][1] * bev, zt]), n = out.length;
      if (inn) {
        const I = edges(inn, -1, flatIn); if (!hid) lip(inn, I, z, zt, bev, side, edge); const iT = inn.map((p, i) => [p[0] - I.mi[i][0] * bev, p[1] - I.mi[i][1] * bev, zt]);
        m = top; for (let i = 0; i < n; i++) { const j = (i + 1) % n; quad(iT[i], oT[i], oT[j], iT[j], [0, 0, 1]); }
      } else {
        const c = mid || out.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n], [0, 0]);
        m = top; for (let i = 0; i < n; i++) tri([...c, zt], oT[i], oT[(i + 1) % n], [0, 0, 1]);
      }
      return o;
    },
    /* Round, from its cross-section: [radius, height], from the outside in. Where
       two lengths of it meet at a shallow angle they are one curve. */
    turned(prof, n, mats) {
      const K = prof.length - 1, nn = []; for (let i = 0; i < K; i++) { const [a, b] = [prof[i], prof[i + 1]], dr = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dr, dz) || 1; nn.push([dz / l, -dr / l]); }
      const mix = (a, b) => { if (!b || a[0] * b[0] + a[1] * b[1] < .72) return a; const v = [a[0] + b[0], a[1] + b[1]], l = Math.hypot(...v); return [v[0] / l, v[1] / l]; };
      for (let i = 0; i < K; i++) {
        const n0 = mix(nn[i], nn[i - 1]), n1 = mix(nn[i], nn[i + 1]), [r0, z0] = prof[i], [r1, z1] = prof[i + 1]; m = Array.isArray(mats) ? mats[i] : mats;
        for (let k = 0; k < n; k++) { const a = k / n * TAU, b = (k + 1) / n * TAU, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
          quad([ox + ca * r0, oy + sa * r0, z0], [ox + cb * r0, oy + sb * r0, z0], [ox + cb * r1, oy + sb * r1, z1], [ox + ca * r1, oy + sa * r1, z1], [ca * n0[0], sa * n0[0], n0[1]], [cb * n0[0], sb * n0[0], n0[1]], [cb * n1[0], sb * n1[0], n1[1]], [ca * n1[0], sa * n1[0], n1[1]]); }
      }
      return o;
    },
    /* A baton cut like a roof: a ridge down it, a long face either side of that and
       a short one at each end. w: half the width at a and at b. */
    baton(a, b, wa, wb, z, foot, h, mat, end = 1) {
      m = mat; const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), t = [dx / l, dy / l], n = [-t[1], t[0]];
      const at = (q, k, zz) => [q[0] + n[0] * k, q[1] + n[1] * k, zz], ra = [a[0] + t[0] * wa * end, a[1] + t[1] * wa * end], rb = [b[0] - t[0] * wb * end, b[1] - t[1] * wb * end], zf = z + foot, zt = zf + h, w = (wa + wb) / 2, s = Math.hypot(w, h);
      for (const k of [-1, 1]) { const f = (q, e) => { const v = [n[0] * k * h * q + t[0] * e * w, n[1] * k * h * q + t[1] * e * w, w], l_ = Math.hypot(...v); return v.map(c => c / l_); }; quad(at(a, k * wa, zf), at(b, k * wb, zf), [...rb, zt], [...ra, zt], f(1.35, -.10), f(1.35, .10), f(.70, .10), f(.70, -.10)); quad(at(a, k * wa, z), at(b, k * wb, z), at(b, k * wb, zf), at(a, k * wa, zf), [n[0] * k, n[1] * k, 0]); }
      for (const [q, r, ww, k] of [[a, ra, wa, -1], [b, rb, wb, 1]]) { const e = Math.hypot(ww * end, h) || 1; tri(at(q, -ww, zf), at(q, ww, zf), [...r, zt], [t[0] * k * h / e, t[1] * k * h / e, ww * end / e]); quad(at(q, -ww, z), at(q, ww, z), at(q, ww, zf), at(q, -ww, zf), [t[0] * k, t[1] * k, 0]); }
      return o;
    },
    /* A hand: pts are [along, half width], from the tail to the point. One side of
       the ridge is polished and the other brushed, so they are never both lit. */
    blade(pts, z, foot, steep, bright, satin) {
      const lean = q => { const l = Math.hypot(1, steep * q); return [steep * q / l, 1 / l]; }, [e0, e1] = lean(1.40), [g0, g1] = lean(.66), zf = z + foot, u = pts.map(([y, w]) => zf + w * steep);
      for (let i = 0; i < pts.length - 1; i++) { const [y0, w0] = pts[i], [y1, w1] = pts[i + 1];
        for (const k of [-1, 1]) { m = k < 0 ? bright : satin; const c = (w1 - w0) / (y1 - y0);
          quad([0, y0, u[i]], [0, y1, u[i + 1]], [k * w1, y1, zf], [k * w0, y0, zf], [k * g0, 0, g1], [k * g0, 0, g1], [k * e0, 0, e1], [k * e0, 0, e1]);
          m = bright; const s = Math.hypot(1, c); quad([k * w0, y0, z], [k * w1, y1, z], [k * w1, y1, zf], [k * w0, y0, zf], [k / s, -c / s, 0]); } }
      return o;
    },
    done() {
      const g = new T.BufferGeometry(), at = (n, a, c, fit = true) => g.setAttribute(n, new T.BufferAttribute(a.slice(0, count * c), c, fit));
      at('position', P, 3, false); at('normal', N, 3); at('aSmear', S, 4); at('aMetal', C, 4); g.setIndex(new T.BufferAttribute(new Uint32Array(I), 1));
      g.boundingSphere = BALL;      // or three works it out, corner by corner, to sort by
      return g;
    }
  };
  return o;
}
const clamp = v => v < -1 ? -1 : v > 1 ? 1 : v;
/* Two circles and what is between them: an arm of a bridge. */
function arm([ax, ay], [bx, by], ra, rb) {
  const d = Math.hypot(bx - ax, by - ay), a = Math.atan2(by - ay, bx - ax), t = Math.acos(clamp((ra - rb) / d)), L = [], n = 12;
  for (let i = 0; i <= n; i++) { const u = a - t + 2 * t * i / n; L.push([bx + Math.cos(u) * rb, by + Math.sin(u) * rb]); }
  for (let i = 0; i <= n; i++) { const u = a + t + (TAU - 2 * t) * i / n; L.push([ax + Math.cos(u) * ra, ay + Math.sin(u) * ra]); }
  return L;
}

/* Teeth. The wheel's pitch circle is r: two wheels whose teeth are the same size
   mesh when they stand r + r apart. */
function toothed(N, r, saw) {
  const p = TAU * r / N, root = r - p * (saw ? .62 : .36), tip = r + p * (saw ? .55 : .28), mid = r + p * .02, L = [];
  const K = saw ? [[-.5, root], [.18, root], [.30, tip], [.38, tip]] : [[-.5, root], [-.28, root], [-.22, mid], [-.10, tip], [.10, tip], [.22, mid], [.28, root]];
  for (let i = 0; i < N; i++) for (const [f, q] of K) { const a = (i + f) / N * TAU; L.push([Math.cos(a) * q, Math.sin(a) * q]); }
  return L;
}
function wheel({ N, r, z, h = .034, spokes = 5, rim = .13, hub = .22, saw, mat = 'bronze' }) {
  const f = forge(), out = toothed(N, r, saw), p = TAU * r / N, ri = r - p * (saw ? .62 : .36) - r * rim, rh = Math.max(.020, r * hub), top = M[mat + 'Turned'], edge = M[mat], bev = Math.min(.006, p * .14);
  if (!spokes) return f.plate(out, { z, h, bev, top, edge, flat: true }).done();
  f.plate(out, { inn: out.map(q => { const l = Math.hypot(...q); return [q[0] / l * ri, q[1] / l * ri]; }), z, h, bev, top, edge, flat: true });
  for (let i = 0; i < spokes; i++) { const a = (i + .5) / spokes * TAU, c = Math.cos(a), s = Math.sin(a); f.plate(arm([c * rh * .5, s * rh * .5], [c * (ri + .004), s * (ri + .004)], r * .050 + .006, r * .034 + .003), { z, h: h * .86, bev: bev * .9, top, edge }); }
  return f.plate(circle(rh, 36), { inn: circle(rh * .4, 36), z, h: h * 1.35, bev: .005, top, edge }).done();
}
/* What a pivot turns in: a ruby, pressed into a bronze ring. */
const setting = (f, x, y, z, r) => { f.from(x, y).turned([[r * 1.75, z], [r * 1.70, z + r * .30], [r * 1.45, z + r * .46], [r * 1.18, z + r * .34], [r * 1.0, z + r * .10]], 28, M.bronze)
  .turned([[r * 1.02, z + r * .12], [r * .80, z + r * .34], [r * .50, z + r * .46], [r * .22, z + r * .50], [r * .16, z + r * .30], [0, z + r * .28]], 28, [M.jewel, M.jewel, M.jewel, M.steel, M.slot]).from(0, 0); };
const screw = (f, x, y, z, r, turn) => { const c = Math.cos(turn), s = Math.sin(turn); f.from(x, y).plate(circle(r, 24, x, y), { z, h: r * .55, bev: r * .22, top: M.steelSun, edge: M.steel }).from(0, 0);
  f.plate([[x - c * r * .86 + s * r * .13, y - s * r * .86 - c * r * .13], [x + c * r * .86 + s * r * .13, y + s * r * .86 - c * r * .13], [x + c * r * .86 - s * r * .13, y + s * r * .86 + c * r * .13], [x - c * r * .86 - s * r * .13, y - s * r * .86 + c * r * .13]], { z: z + r * .5, h: r * .075, bev: r * .02, top: M.slot, edge: M.slot }); };

/* The twelve, in strokes, standing with their feet to the middle the way they do
   on a tower. */
const ROMAN = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
const NUM_R = .724, NUM_H = .092, FACE = .08;
function numeral(f, i) {
  const a = i / 12 * TAU, c = Math.cos(a), s = Math.sin(a), at = (x, y) => [x * c + (NUM_R + y) * s, -x * s + (NUM_R + y) * c];
  const W = { I: .047, V: .108, X: .108 }, txt = ROMAN[i], wide = [...txt].reduce((n, ch) => n + W[ch], 0), fat = .0155, thin = .0058, H = NUM_H, B = M.bronze;
  let x = -wide / 2;
  for (const g of txt) {
    const w = W[g], l = x + w / 2, k = w * .33;
    if (g === 'I') f.baton(at(l, -H), at(l, H), fat, fat, FACE, .012, .011, B, .6);
    if (g === 'V') { f.baton(at(l + k, H), at(l + .004, -H), thin, thin, FACE, .010, .005, B); f.baton(at(l - k, H), at(l, -H), fat, fat * .74, FACE, .012, .011, B, .6); }
    if (g === 'X') { f.baton(at(l + k, H), at(l - k, -H), thin, thin, FACE, .010, .005, B); f.baton(at(l - k, H), at(l + k, -H), fat, fat, FACE, .012, .011, B, .6); }
    x += w;
  }
  for (const y of [-H, H]) f.baton(at(-wide / 2 + .003, y), at(wide / 2 - .003, y), .0056, .0056, FACE, .011, .005, B);
}

/* ==========================================================================
   3 · LIGHTING IT
   ====================================================================== */
const BLADES = 9, EXT = 1.06, SHUT = -.20;
const PART_VERT = `
  attribute vec4 aSmear, aMetal; uniform mat4 uInv; varying vec3 vD, vN, vS; varying vec4 vC; varying vec2 vL; varying float vK;
  void main() {
    mat4 m = uInv * modelMatrix; vec4 p = m * vec4(position, 1.); vD = p.xyz; vN = mat3(m) * normal; vS = mat3(m) * aSmear.xyz * 2.;
    vC = aMetal * aMetal; vL = position.xy; vK = aSmear.w * 8.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }`;
/* The back of it is a shutter: nine blades, each lying on the one before it.
   Returns how far onto its own blade a place is, and how far under the next. */
const IRIS = `
  uniform float uIris;
  vec4 iris(vec2 p) {
    float turn = uIris * 1.5 + .35, step_ = 6.2831853 / ${BLADES}.; vec4 best = vec4(-1., 1., 0., 0.);
    for (int i = 0; i < ${BLADES}; i++) {
      float a = float(i) * step_ + turn, b = a + step_; vec2 d = vec2(cos(a), sin(a)), e = vec2(cos(b), sin(b));
      float s = dot(p, d) - uIris, n = dot(p, e) - uIris; if (s > 0. && n <= 0.) best = vec4(s, -n, d);
    }
    return best;
  }`;
/* Four lamps with an edge to them, and next to nothing else. `sm` is what the
   scratches do: the way they are smeared, and how far. b: how soft. */
const STUDIO = `
  uniform vec3 uL[4], uU[4], uV[4], uC[4]; uniform vec2 uS[4];
  float in_(float x) { return x / sqrt(1. + x * x); }
  float lamp(vec2 q, vec2 s, float b) { return .25 * (in_((q.x + s.x) / b) - in_((q.x - s.x) / b)) * (in_((q.y + s.y) / b) - in_((q.y - s.y) / b)); }
  vec3 studio(vec3 r, vec3 sm, float b, float sh) {
    vec3 c = mix(vec3(.011, .010, .012), vec3(.034, .034, .042), smoothstep(-.5, 1., r.y * .7 + r.z * .4)); bool far = dot(sm, sm) > .0004;
    for (int i = 0; i < 4; i++) {
      vec2 p = vec2(dot(r, uU[i]), dot(r, uV[i])), dp = vec2(dot(sm, uU[i]), dot(sm, uV[i])); float d = dot(r, uL[i]), dd = dot(sm, uL[i]), I = 0.;
      if (far) { float bb = b + length(dp) * .16; for (int k = -4; k <= 4; k++) { float t = float(k) * .25, w = exp(-t * t * 1.6) * .142, z = d + dd * t; I += w * lamp((p + dp * t) / max(z, .15), uS[i], bb) * smoothstep(0., .3, z); } }
      else I = lamp(p / max(d, .15), uS[i], b) * smoothstep(0., .3, d);
      c += uC[i] * I * (i == 0 ? sh : 1.);
    }
    return c;
  }`;
const FILM = `
  vec3 roll(vec3 x) { return clamp(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), 0., 1.); }
  /* Bronze that is bright is still bronze: half of the roll-off is by how bright it
     is, and leaves the colour where it was. */
  vec3 film(vec3 x) { float l = max(max(x.r, x.g), max(x.b, 1e-4)); return pow(mix(roll(x), x / l * roll(vec3(l)).r, .62), vec3(1. / 2.2)); }`;
const PART_FRAG = `
  uniform sampler2D uH; uniform float uTex, uAmt, uShow, uGlow, uDeep; uniform vec3 uEye, uSun, uHot;
  varying vec3 vD, vN, vS; varying vec4 vC; varying vec2 vL; varying float vK;
  ${NOISE} ${IRIS} ${STUDIO} ${FILM}
  float high(vec2 p, float w) { return textureLod(uH, p / ${(EXT * 2).toFixed(2)} + .5, log2(max(w * uTex, 1.))).r; }
  /* How much of the lamp can be seen from here: further things have softer edges. */
  float sun(vec3 p) {
    float s = 1., d = .012; vec3 l = normalize(vec3(uSun.xy, max(uSun.z, .34)));
    for (int i = 0; i < 9; i++) { vec3 q = p + l * d; float w = d * .25; s = min(s, smoothstep(w, -w, high(q.xy, w) - q.z - .002)); d *= 1.55; }
    return s;
  }
  float open_(vec3 p, vec3 n) {
    float a = 1.; a *= 1. - .42 * smoothstep(.1, 1.5, (high(p.xy + n.xy * .014, .022) - p.z) / .022); a *= 1. - .46 * smoothstep(.1, 1.5, (high(p.xy + n.xy * .035, .06) - p.z) / .06);
    return a * (1. - .42 * smoothstep(.1, 1.4, (high(p.xy + n.xy * .08, .16) - p.z) / .16));
  }
  void main() {
    vec3 n = normalize(vN), v = normalize(uEye - vD), sm = vS, F0 = vC.rgb; float k = floor(vK + .5), ro = vC.a, tone = 1., dark = 1.;
    float px = length(fwidth(vL)), rr = length(vL);
    #ifdef BACK
    {
      vec4 q = iris(vD.xy); if (q.x < 0.) discard;
      sm = vec3(q.zw, 0.) * 1.7; float e = smoothstep(.008 + px, .0, q.x);
      n = normalize(vec3(-q.zw * (.05 + 1.1 * e) + vec2(-q.w, q.z) * .05, 1.)); F0 = mix(F0, vec3(.42, .30, .20), e * .8);
      dark = mix(.25, 1., smoothstep(0., .075, q.y)); tone = .82 + .36 * mix(.5, n1(dot(vD.xy, vec2(-q.w, q.z)) * 420. + q.z * 90.), smoothstep(1.6, .4, px * 420.));
    }
    #else
    if (k > .5 && k < 4.5) {
      /* the scratches themselves, as far as there are pixels for them */
      float u = k == 2. ? rr * 620. : k == 3. ? dot(vL, normalize(vS.xy + 1e-4)) * 700. : atan(vL.y, vL.x) * 150., w = k == 2. ? px * 620. : k == 3. ? px * 700. : px / max(rr, .01) * 150.;
      float g = mix(.5, n1(u) * .6 + n1(u * .23 + 7.) * .4, smoothstep(1.8, .5, w)); g = mix(g, n1(u * .11 + 31.), .35);
      tone = .70 + .60 * g; sm *= .78 + .44 * g;
    }
    #endif
    vec3 dn = fwidth(n); ro = sqrt(ro * ro + min(dot(dn, dn) * .35, .10));
    float nv = clamp(dot(n, v), .02, 1.), ao = mix(1., open_(vD, n), uDeep), sh = mix(1., sun(vD + n * .004), uDeep), b = ro * ro * 1.9 + .018, f5 = pow(1. - nv, 5.);
    vec3 r = reflect(-v, n), c;
    vec3 F = F0 + (max(vec3(1. - ro), F0) - F0) * f5 * .8;
    if (k > 4.5 && k < 5.5) {
      /* a ruby: most of it is light that went in one side and out at the other */
      float in_l = pow(clamp(1. - dot(n, uSun), 0., 1.), 2.) * .8 + .12 * nv; c = F0 * (in_l * length(uC[0]) * .10 + .05) * ao + studio(r, vec3(0.), .03, sh) * (.06 + .7 * f5);
    } else c = studio(r, sm - n * dot(sm, n), b, sh) * F * tone;
    /* it cannot reflect a lamp it has its back to: that way is only the works */
    c *= mix(1., ao, .9) * dark * mix(.35, 1., smoothstep(-.35, .15, r.z + (1. - ao)));
    if (k > 3.5 && k < 4.5) c += studio(reflect(-v, vec3(0., 0., 1.)), vec3(0.), .035, sh) * (.035 + .6 * pow(1. - max(v.z, 0.), 5.)) * ao;
    c += uHot * uGlow * (.18 + 1.1 * pow(max(dot(n, vec3(-.46, .55, .70)), 0.), 3.));
    gl_FragColor = vec4(film(c * uAmt) + (h2(gl_FragCoord.xy) - .5) / 255., 1.) * uShow;
  }`;
/* How high everything stands, seen from straight in front. */
const HIGH_VERT = `uniform mat4 uAt; uniform float uShow; varying float vZ; varying vec2 vP; void main() { vec4 p = uAt * vec4(position, 1.); vZ = mix(${SHUT.toFixed(2)}, p.z, uShow); vP = p.xy; gl_Position = vec4(p.xy / ${EXT.toFixed(2)}, -vZ * 1.6, 1.); }`;
const HIGH_FRAG = `varying float vZ; void main() { gl_FragColor = vec4(vZ, 0., 0., 1.); }`;

/* The crystal over it. All there is to see of one is the room in it: the lamp,
   and a tall window with two lights and a bar across. */
const GLASS_VERT = `uniform mat4 uInv; varying vec3 vD, vN; void main() { mat4 m = uInv * modelMatrix; vD = (m * vec4(position, 1.)).xyz; vN = mat3(m) * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const GLASS_FRAG = `
  uniform float uAmt, uShow; uniform vec3 uEye; uniform vec2 uPane; varying vec3 vD, vN; ${STUDIO}
  void main() {
    vec3 n = normalize(vN), v = normalize(uEye - vD), r = reflect(-v, n); float f = .04 + .96 * pow(1. - clamp(dot(n, v), 0., 1.), 5.);
    vec2 p = r.xy / max(r.z, .2) - uPane; p.x += p.y * .10; float w = .115, y0 = .13, R = w * 1.25, x = abs(p.x);
    float d = p.y < y0 ? max(x - w, -.24 - p.y) : length(vec2(x + R - w, p.y - y0)) - R, b = .010;
    float pane = smoothstep(b, -b, d) * smoothstep(.006, .016, x) * smoothstep(.006, .016, abs(p.y - .045)) * (.45 + .9 * smoothstep(-.25, .3, p.y));
    vec3 c = studio(r, vec3(0.), .05, 1.) * f * .75 + vec3(.62, .72, 1.) * pane * .034;
    gl_FragColor = vec4(c * uAmt * uShow, 0.);
  }`;
/* And the light that gets past it onto whatever it is standing against. */
const POOL_FRAG = `
  uniform float uAmt; uniform vec3 uTint; uniform vec2 uFrom; varying vec2 vP;
  float h2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    float r = length(vP - uFrom * .42), s = length(vP + uFrom * .10); float g = exp(-r * r * .42) * .6 + exp(-r * r * .13) * .25;
    g *= mix(.30, 1., smoothstep(.96, 1.42, s)) * smoothstep(3.6, 1.6, length(vP));
    gl_FragColor = vec4(uTint * g * uAmt + (h2(gl_FragCoord.xy) - .5) / 255. * step(.002, uAmt * g), 0.);
  }`;

/* ==========================================================================
   4 · THE WORKS
   --------------------------------------------------------------------------
   on: the wheel this one is driven by, and at what bearing from it. Its place,
       its speed and where its teeth fall all follow from that
   ax: shares an axle with that wheel, so it turns as that does
   They all stand lower than the back of the dial, so when they let go of each
   other they can slide away under it.
   ====================================================================== */
const TRAIN = [
  { id: 'centre', N: 40, r: .200, z: -.130, at: [0, 0], spokes: 5 },
  { id: 'barrel', N: 64, on: 'centre', dir: 56, z: -.130, spokes: 0 },
  { id: 'motion', N: 28, on: 'centre', dir: -13, z: -.130, spokes: 4, mat: 'steel' },
  { id: 'third',  N: 34, on: 'centre', dir: 173, z: -.130, spokes: 5 },
  { id: 'third2', N: 30, ax: 'third', r: .118, z: -.088, h: .026, spokes: 4, mat: 'steel' },
  { id: 'fourth', N: 26, on: 'third2', dir: 262, z: -.088, h: .026, spokes: 0, mat: 'steel' },
  { id: 'fourth2', N: 48, ax: 'fourth', r: .132, z: -.055, h: .022, spokes: 5 },
  { id: 'escape', N: 15, at: [-.232, -.258], r: .078, z: -.052, h: .020, spokes: 4, saw: true, mat: 'steel', rim: .10 }
];
const SKY = [-.182, .345, .152], BAL = [.095, -.335], BAL_R = .196, BEAT = 5.2;

/* `breath` gives the page a turn, if it has been waiting for one; it is called
   between the pieces, none of which takes long by itself. `prime` is told about
   each mesh as soon as there is one, so that the driver can be putting its program
   together while the next is still being cut. */
export async function buildClock({ light, breath = () => {}, prime = () => {} }) {
  const g = new T.Group(), dial = new T.Group(); g.add(dial);
  const all = [], relief = new T.Scene(), casts = [];
  const lamps = { uL: { value: [0, 1, 2, 3].map(() => new T.Vector3(0, 0, 1)) }, uU: { value: [0, 1, 2, 3].map(() => new T.Vector3(1, 0, 0)) }, uV: { value: [0, 1, 2, 3].map(() => new T.Vector3(0, 1, 0)) }, uC: { value: [0, 1, 2, 3].map(() => new T.Vector3()) },
    uS: { value: [new T.Vector2(.42, .26), new T.Vector2(.75, .55), new T.Vector2(1.5, .10), new T.Vector2(2.4, .9)] } };
  const size = light ? 512 : 1024, high = new T.WebGLRenderTarget(size, size, { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, depthBuffer: true });
  const all_ = { ...lamps, uInv: { value: new T.Matrix4() }, uEye: { value: new T.Vector3(0, 0, 9) }, uAmt: { value: 1 }, uIris: { value: 0 }, uH: { value: high.texture }, uTex: { value: size / (EXT * 2) }, uDeep: { value: 0 }, uSun: { value: new T.Vector3(0, 0, 1) }, uHot: { value: new T.Color(1.5, .50, .12) } };

  const metal = (geo, order, extra = {}) => {
    const u = { ...all_, uShow: { value: 1 }, uGlow: { value: 0 } };
    const m = new T.Mesh(geo, new T.ShaderMaterial({ vertexShader: PART_VERT, fragmentShader: (extra.back ? '#define BACK\n' : '') + PART_FRAG, side: T.DoubleSide, ...OVER, transparent: false, depthWrite: true, uniforms: u }));
    m.renderOrder = m.userData.order = order; m.frustumCulled = false; dial.add(m); all.push(m);
    const c = new T.Mesh(geo, new T.ShaderMaterial({ vertexShader: HIGH_VERT, fragmentShader: extra.back ? HIGH_FRAG.replace('void main() {', `varying vec2 vP; ${IRIS} void main() { if (iris(vP).x < 0.) discard;`) : HIGH_FRAG, side: T.DoubleSide, uniforms: { uAt: { value: m.matrix }, uShow: u.uShow, uIris: all_.uIris } }));
    c.frustumCulled = false; relief.add(c); casts.push([m, c]);
    m.show = v => { u.uShow.value = v; m.visible = v > .004; }; m.glow = u.uGlow; prime(m); return m;
  };

  /* --- the back, and the light round it --- */
  const pool = new T.Mesh(new T.PlaneGeometry(8, 8), new T.ShaderMaterial({ vertexShader: `varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, fragmentShader: POOL_FRAG, ...GLOW, transparent: false, depthTest: false, uniforms: { uAmt: { value: 0 }, uTint: { value: new T.Vector3() }, uFrom: { value: new T.Vector2() } } }));
  pool.position.z = -.30; pool.renderOrder = -5.98; pool.frustumCulled = false; dial.add(pool);
  const back = metal(forge().turned([[.64, SHUT], [.32, SHUT], [.0001, SHUT]], 72, M.shutter).done(), -5.9, { back: true });

  /* --- wheels --- */
  const by = {}, wheels = [];
  for (const d of TRAIN) {
    const up = by[d.on || d.ax], w = { ...d };
    if (d.on) { w.r = up.r * d.N / up.N; const a = d.dir * DEG; w.at = [up.at[0] + Math.cos(a) * (up.r + w.r), up.at[1] + Math.sin(a) * (up.r + w.r)]; w.phi = a; }
    if (d.ax) w.at = up.at;
    w.up = up; w.m = metal(wheel(w), -5.6); by[d.id] = w; wheels.push(w); await breath();
  }
  /* The one that goes to and fro, on the spring that sends it back, whether or not
     anybody is scrolling: everything else on here is waiting for it. */
  const b = forge(), br = BAL_R;
  b.plate(circle(br, 96), { inn: circle(br * .84, 96), z: -.030, h: .026, bev: .006, top: M.bronzeTurned, edge: M.bronze });
  b.plate(arm([-br * .88, 0], [br * .88, 0], .011, .011), { z: -.030, h: .020, bev: .004, top: M.bronzeTurned, edge: M.bronze });
  for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * TAU; screw(b, Math.cos(a) * br * .92, Math.sin(a) * br * .92, -.006, .0125, a * 3); }
  for (let i = 0, n = 300, q = null; i <= n; i++) { const a = i / n * TAU * 7.4, r = lerp(.022, br * .60, i / n), p = [Math.cos(a) * r, Math.sin(a) * r]; if (q) b.baton(q, p, .0017, .0017, -.016, .010, .0008, M.steel, 0); q = p; }
  b.plate(circle(.024, 28), { z: -.03, h: .034, bev: .005, top: M.steelTurned, edge: M.steel });
  const balance = metal(b.done(), -5.55); wheels.push({ m: balance, at: BAL, id: 'balance' }); await breath();
  /* The part that ticks: it lets one tooth of the escape wheel by, and then the
     next, each time that swings past. */
  const fk = forge(), e = by.escape.at, pv = [lerp(e[0], BAL[0], .40), lerp(e[1], BAL[1], .40)], fa = Math.atan2(BAL[1] - e[1], BAL[0] - e[0]);
  fk.plate(arm([-.012, 0], [.105, 0], .012, .006), { z: -.048, h: .016, bev: .003, top: M.steelSun, edge: M.steel });
  for (const k of [-1, 1]) { fk.plate(arm([0, 0], [-.052, k * .066], .010, .008), { z: -.048, h: .016, bev: .003, top: M.steelSun, edge: M.steel }); fk.plate(arm([-.050, k * .064], [-.074, k * .056], .006, .005), { z: -.046, h: .018, bev: .002, top: M.jewel, edge: M.jewel }); }
  const fork = metal(fk.done(), -5.55); wheels.push({ m: fork, at: pv, id: 'fork' });

  const sk = forge(), up_ = SKY[2] * .50; sk.plate(circle(SKY[2] + .002, 72), { z: -.090, h: .010, bev: .001, top: M.night, edge: M.black });
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, c = Math.cos(a), s = Math.sin(a), r0 = .036, r1 = i % 2 ? .048 : .060; sk.baton([c * r0, up_ + s * r0], [c * r1, up_ + s * r1], .0062, .0006, -.080, .003, .003, M.bronze, .2); }
  sk.from(0, up_).turned([[.034, -.080], [.031, -.070], [.024, -.063], [.013, -.059], [0, -.058]], 32, { c: BRONZE, r: .40, k: 0 });
  sk.from(0, -up_).turned([[.044, -.080], [.040, -.068], [.031, -.060], [.017, -.055], [0, -.054]], 36, { c: [.74, .73, .72], r: .42, k: 0 }).from(0, 0);
  for (const [x, y, q] of [[.075, -.05, .0034], [-.088, -.045, .0026], [.052, -.118, .0024], [-.066, -.112, .0036], [-.052, -.022, .0022], [.112, -.082, .0026], [.030, -.018, .0020], [-.118, -.074, .0020]]) sk.plate(circle(q, 8, x, y), { z: -.081, h: .004, bev: .001, top: M.steel, edge: M.steel });
  const sky = metal(sk.done(), -5.55); sky.position.set(SKY[0], SKY[1], 0); await breath();

  /* --- what holds them: thin arms in from the edge, and a jewel at every pivot --- */
  const at = id => by[id].at, br1 = forge(), rr = (a, r) => [Math.cos(a * DEG) * r, Math.sin(a * DEG) * r];
  const span = (f, pts, z, h = .020) => { for (let i = 0; i < pts.length - 1; i++) { const [p, q] = [pts[i], pts[i + 1]], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy); f.plate(arm(p, q, p[2], q[2]), { z: z + i * .0006, h, bev: .0065, top: { ...M.blackSatin, d: [-dy / l, dx / l] }, edge: M.steel, side: M.black }); } };
  span(br1, [[...rr(158, .66), .046], [...at('third'), .034], [...at('fourth'), .030], [...rr(214, .64), .040]], -.030);
  span(br1, [[...rr(-22, .66), .042], [...at('motion'), .034]], -.085);
  span(br1, [[...rr(-52, .66), .050], [...BAL, .036]], .002, .018);
  setting(br1, ...at('third'), -.010, .0155); setting(br1, ...at('fourth'), -.010, .0145); setting(br1, ...at('motion'), -.065, .015); setting(br1, ...BAL, .020, .0175); setting(br1, ...at('escape'), -.028, .010); setting(br1, ...pv, -.030, .009);
  screw(br1, ...rr(158, .545), -.010, .020, .7); screw(br1, ...rr(214, .535), -.009, .019, 2.1); screw(br1, ...rr(-22, .545), -.065, .019, 1.2); screw(br1, ...rr(-52, .53), .020, .021, .3);
  /* the day, and what comes after it: a sun and a moon on one disc, half of it
     behind a cover. The sun is up at nine and the moon by five */
  const [sx, sy, sr] = SKY; br1.from(sx, sy).plate(circle(sr + .020, 80, sx, sy), { inn: circle(sr, 80, sx, sy), z: -.080, h: .040, bev: .006, top: M.bronzeTurned, edge: M.bronze });
  const lid = []; for (let i = 0; i <= 20; i++) { const u = i / 20 * 2 - 1; lid.push([u * (sr + .004), sr * .10 * (1 - u * u) - sr * .02]); }
  for (let i = 1; i < 24; i++) { const u = -i / 24 * Math.PI; lid.push([Math.cos(u) * (sr + .004), Math.sin(u) * (sr + .004)]); }
  br1.plate(lid.map(q => [q[0] + sx, q[1] + sy]).reverse(), { z: -.070, h: .018, bev: .004, top: { ...M.blackSatin, d: [0, 1] }, edge: M.bronze, flat: true, mid: [sx, sy - sr * .45] }).from(0, 0);
  const [bx, by_] = at('barrel'); br1.from(bx, by_).plate(circle(.128, 60, bx, by_), { z: -.096, h: .020, bev: .005, top: M.steelSun, edge: M.steel }).plate(circle(.062, 40, bx, by_), { z: -.080, h: .018, bev: .005, top: M.bronzeSun, edge: M.bronze }).from(0, 0); screw(br1, bx, by_, -.064, .034, 1.0);
  const bridges = metal(br1.done(), -5.5); await breath();

  /* --- the dial --- */
  const f = forge(), n = light ? 120 : 200;
  /* the case: a coin edge, a round shoulder, and a thin bronze lip inside it */
  f.plate(toothed(240, .990), { inn: circle(.90, 240 * 7), z: -.12, h: .20, bev: .003, top: M.black, edge: M.black, flat: true, hid: true });
  const dome = Array.from({ length: 15 }, (_, i) => { const u = i / 14 * Math.PI; return [.947 + Math.cos(u) * .037, .085 + Math.pow(Math.sin(u), .8) * .078]; });
  await breath(); f.turned([[.984, .06], ...dome, [.910, .06]], n, M.case); await breath();
  f.turned([[.911, .110], [.909, .122], [.903, .128], [.897, .124], [.894, .114], [.894, .088]], n, M.bronze);
  /* the flange the minutes are on, falling to the dial */
  f.turned([[.895, .112], [.848, FACE + .004], [.846, FACE - .01]], n, [M.blackTurned, M.black]);
  for (let i = 0; i < 60; i++) { const a = i / 60 * TAU, s = Math.sin(a), c = Math.cos(a), five = i % 5 === 0, r0 = five ? .852 : .857, r1 = five ? .890 : .879, w = five ? .0052 : .0017; f.baton([s * r0, c * r0], [s * r1, c * r1], w, w, FACE + .013, five ? .014 : .010, five ? .005 : .001, five ? M.bronze : M.steel, five ? .8 : 0); }
  await breath();
  /* the ring the hours are on, and the edge of the hole in it */
  f.plate(circle(.850, n), { inn: circle(.598, n), z: .015, h: FACE - .015, bev: .004, top: M.dial, edge: M.black });
  f.turned([[.612, FACE - .004], [.609, FACE + .010], [.602, FACE + .015], [.594, FACE + .011], [.586, FACE - .004], [.580, .020], [.584, .0]], n, [M.bronze, M.bronze, M.bronze, M.bronze, M.blackTurned, M.black]);
  for (let i = 0; i < 12; i++) if (i !== 9 && i !== 5) numeral(f, i);
  const face = metal(f.done(), -5.4), hour = i => { const h = forge(); numeral(h, i); return metal(h.done(), -5.4); }, nine = hour(9), five = hour(5); await breath();

  /* --- the hands --- */
  const satin = M.bronzeSatin;
  const hh = metal(forge().blade([[-.150, .006], [-.112, .021], [-.050, .017], [.0, .022], [.33, .050], [.605, .0004]], .120, .010, .42, M.bronze, satin).done(), -5.3);
  const mh = metal(forge().blade([[-.190, .005], [-.150, .017], [-.060, .0125], [.0, .016], [.34, .027], [.835, .0004]], .160, .009, .44, M.bronze, satin).done(), -5.2);
  const cp = forge(); cp.plate(circle(.046, 48), { z: .10, h: .088, bev: .008, top: M.bronzeTurned, edge: M.bronze }); cp.from(0, 0).turned([[.022, .187], [.019, .196], [.011, .202], [0, .204]], 28, M.case);
  const cap = metal(cp.done(), -5.1);

  /* --- the crystal --- */
  const cr = Array.from({ length: 13 }, (_, i) => { const u = 1 - i / 12; return [.905 * u, .225 + .115 * (1 - u * u)]; }), gg = forge().turned(cr, 72, M.steel).done();
  const crystal = new T.Mesh(gg, new T.ShaderMaterial({ vertexShader: GLASS_VERT, fragmentShader: GLASS_FRAG, ...GLOW, uniforms: { ...all_, uAmt: { value: 1 }, uShow: { value: 1 }, uPane: { value: new T.Vector2(-.30, .20) } } }));
  crystal.renderOrder = -5.05; crystal.frustumCulled = false; dial.add(crystal);

  /* ------------------------------------------------------------------------
     hrs    9 to 17
     yaw    how far round it is still to come to face us
     day    how much light there is on it, and moon: how much there is behind it
     apart  0 to 1: the works letting go of each other, and the shutter opening
     iron   how much of the dial is there, hands: of them, shown: of any of it
     eye    where it is being looked at from
     --------------------------------------------------------------------- */
  const _q = new T.Quaternion(), _y = new T.Vector3(0, 1, 0), _x = new T.Vector3(1, 0, 0), _t = new T.Vector3();
  const put = (i, az, el, tint, amt, roll) => {
    const L = lamps.uL.value[i].set(Math.cos(az) * Math.cos(el), Math.sin(az) * Math.cos(el), Math.sin(el)).applyQuaternion(_q), U = lamps.uU.value[i].set(-Math.sin(az), Math.cos(az), 0).applyQuaternion(_q), V = lamps.uV.value[i].crossVectors(L, U);
    if (roll) { _t.copy(U); U.applyAxisAngle(L, roll); V.crossVectors(L, U); }
    lamps.uC.value[i].set(tint[0] * amt, tint[1] * amt, tint[2] * amt);
  };
  function pose({ hrs, t, yaw = 0, day = 1, moon = 0, apart = 0, iron = 1, hands = 1, shown = 1, works = 1, strike = 0, still, eye }) {
    const h = hrs - 9, d = clamp01(h / 8), turn = h * TAU, swing = still ? .6 : Math.sin(t * BEAT), beat = still ? 0 : t * BEAT / Math.PI, tick = Math.floor(beat) + ss(beat % 1, 0, .22);
    for (const w of wheels) {
      if (w.N) {
        if (w.up && w.on) { const u = w.up; w.a = w.phi + Math.PI - TAU / w.N * (.5 - (w.phi - u.a) * u.N / TAU); }
        else if (w.saw) w.a = -tick * TAU / w.N * .5 - turn * .25;
        else if (w.up) w.a = w.up.a;
        else w.a = -turn * .32 - (still ? 0 : tick * .004) - apart * 1.4;
        w.m.rotation.z = w.a;
      } else w.m.rotation.z = w.id === 'balance' ? swing * 1.35 : fa + (tick % 2 < 1 ? 1 : -1) * lerp(.12, -.12, ss(beat % 1, 0, .22)) * (still ? 0 : 1);
      const k = apart * apart * (3 - 2 * apart), l = Math.hypot(...w.at) || 1, gx = w.id === 'centre' ? -.4 : w.at[0] / l, gy = w.id === 'centre' ? .9 : w.at[1] / l;
      const far = Math.max(0, .96 - (w.id === 'balance' ? BAL_R : w.r || .1) - Math.hypot(...w.at)) * k;
      w.m.position.set(w.at[0] + gx * far, w.at[1] + gy * far, 0); w.m.show(shown * works * (1 - (w.id === 'barrel' ? ss(apart, .05, .50) : ss(apart, .60, 1))));
    }
    for (const m of [bridges, sky]) m.show(shown * works * (1 - ss(apart, .10, .55))); sky.rotation.z = -d * Math.PI; back.show(shown * works * (1 - ss(apart, .80, 1))); all_.uIris.value = .66 * ss(apart, .05, .80);
    hh.rotation.z = -hrs / 12 * TAU; mh.rotation.z = -turn; for (const m of [hh, mh, cap]) m.show(shown * hands); for (const m of [face, nine, five]) m.show(shown * iron);
    nine.glow.value = .42 * (1 - ss(h, .2, 1.4)) * day; five.glow.value = Math.min(1.4, ss(h, 7.55, 8) * .5 + strike * .9) * day;

    const solid = shown * iron * hands * works >= 1 && !apart;
    if (solid !== pose.solid) { pose.solid = solid; for (const m of all) m.renderOrder = solid ? -11 - m.userData.order : m.userData.order; }

    /* the lamps: the day, the sky across from it, a long tube overhead, and what
       is behind */
    dial.rotation.y = yaw; _q.setFromAxisAngle(_y, -yaw);
    const az = lerp(14, 200, d) * DEG, el = lerp(27, 21, d) * DEG + Math.sin(d * Math.PI) * 14 * DEG, noon = Math.sin(d * Math.PI), late = ss(d, .55, 1), tint = [1, lerp(lerp(.80, .93, noon), .60, late), lerp(lerp(.60, .84, noon), .30, late)];
    put(0, az, el, tint, 11 * day * (1 + strike * .8), 0); put(1, az + Math.PI, 30 * DEG, [.55, .68, 1], .55 * day + .9 * moon, 0);
    put(2, 90 * DEG, 52 * DEG, [1, .95, .92], 1.1 * day + .35 * moon, 0); put(3, 90 * DEG, -62 * DEG, [.42, .58, 1], .55 + 2.6 * moon, 0);
    all_.uSun.value.copy(lamps.uL.value[0]);
    pool.material.uniforms.uTint.value.set(tint[0], tint[1] * .82, tint[2] * .72); pool.material.uniforms.uFrom.value.set(Math.cos(az), Math.sin(az) * .8); pool.material.uniforms.uAmt.value = .085 * day * shown * iron * (1 + strike); pool.visible = pool.material.uniforms.uAmt.value > .001;
    crystal.material.uniforms.uAmt.value = Math.max(day, moon * .6); crystal.material.uniforms.uShow.value = shown * hands * iron; crystal.visible = shown * hands * iron > .004;
    g.updateMatrixWorld(true); all_.uInv.value.copy(dial.matrixWorld).invert(); if (eye) all_.uEye.value.copy(eye).applyMatrix4(all_.uInv.value);
  }
  /* The picture of its heights. Before the frame it is for, and after pose(). */
  const from = new T.PerspectiveCamera(); let deep = null;
  function heights(renderer) {
    if (deep === null) { deep = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'); all_.uDeep.value = +deep; }
    if (!deep) return;
    for (const [m, c] of casts) c.visible = m.visible;
    const was = renderer.getRenderTarget(); renderer.setRenderTarget(high); renderer.clear(); renderer.render(relief, from); renderer.setRenderTarget(was);
  }
  /* The programs of that picture, asked for ahead like the rest of them. */
  const ready = renderer => { const was = renderer.getRenderTarget(); renderer.setRenderTarget(high); const p = renderer.compileAsync(relief, from); renderer.setRenderTarget(was); return p; };
  return { g, pose, heights, ready, all: [...all, pool, crystal], relief };
}
export const DAY_R = .872;      // where the thread lies on it, between the minutes and the case