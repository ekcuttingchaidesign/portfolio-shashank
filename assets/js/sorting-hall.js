/* ============================================================================
   The hall round the sorting, in the cut that opens on the hat (?cut=hat).

   In the other two the room is a window in the dark, and that is all it is. Here
   the hat reads him, which takes a while, so there has to be a room to wait in:
   the stone the window is cut in, and candles. The candles are what lights it.
   Every one of them belongs to a lamp, and the lamps are what the wall, the floor
   and he are lit by, so where there is a flame there is a reason for the light.

   The stone is drawn once, into a texture: which way each bit of it faces and how
   pale it is. The wall then only has to look that up and add up the lamps.
   ========================================================================== */
import { T, clamp01, lerp, GLOW, OVER } from './sorting-kit.js';
import { WALL_Z, FLOOR_Y, BEND, LANCET, LAMPS, LAMP_GLSL } from './sorting-room.js';

export const MINDS = 4;
const TILE = [7, 3.5], TALL = 5.4, WIDE = 7.6;
const REPEAT = 1000;                  // three's RepeatWrapping, which is not in the bundle

/* ==========================================================================
   1 · THE STONE
   --------------------------------------------------------------------------
   Twelve courses to a tile, no two cut to the same lengths. Everything in it
   repeats on the tile, so the joins cannot be found.
   ====================================================================== */
const STONE_FRAG = `
  varying vec2 vP;
  const vec2 TILE = vec2(${TILE[0].toFixed(1)}, ${TILE[1].toFixed(1)}); const float ROWS = 12.;
  float h2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float pn(vec2 p, vec2 per) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    #define H(o) h2(mod(i + o, per))
    return mix(mix(H(vec2(0., 0.)), H(vec2(1., 0.)), f.x), mix(H(vec2(0., 1.)), H(vec2(1., 1.)), f.x), f.y); }
  float pf(vec2 u, vec2 per) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * pn(u * per, per); per *= 2.; a *= .5; } return s; }
  /* x: how far out it stands. y: how pale it is. z: how deep in a joint */
  vec3 stone(vec2 u) {
    u = fract(u);
    float r = floor(u.y * ROWS), fy = fract(u.y * ROWS), n = 9. + floor(h2(vec2(r, 3.7)) * 4.);
    float x = u.x * n + h2(vec2(r, 9.1)), c = floor(x), fx = fract(x);
    float a = (h2(vec2(mod(c, n), r + 20.)) - .5) * .52, b = (h2(vec2(mod(c + 1., n), r + 20.)) - .5) * .52, L, R;
    if (fx < a) { c -= 1.; L = fx + 1. - (h2(vec2(mod(c, n), r + 20.)) - .5) * .52; R = a - fx; }
    else if (fx > 1. + b) { L = fx - 1. - b; R = 1. + (h2(vec2(mod(c + 2., n), r + 20.)) - .5) * .52 + 1. - fx; c += 1.; }
    else { L = fx - a; R = 1. + b - fx; }
    vec2 id = vec2(mod(c, n), r);
    float w = TILE.x / n, h = TILE.y / ROWS, rough = pf(u, vec2(28., 14.)), fine = pf(u + .37, vec2(110., 55.));
    vec2 e = vec2(min(L, R) * w, min(fy, 1. - fy) * h) - (rough - .5) * .030;
    float d = min(e.x, e.y); d = mix(d, min(d, length(max(.045 - e, 0.)) > .045 ? 0. : d), .8);
    float up = smoothstep(.002, .034, d);
    float tilt = (h2(id + 5.) - .5) * (fy - .5) * .30 + (h2(id + 8.) - .5) * ((L - R)) * .22;
    float z = up * (.62 + .26 * h2(id + 2.) + tilt) + (rough - .5) * .55 * up + (fine - .5) * .16;
    float tone = (.70 + .42 * h2(id + 1.)) * (.74 + .52 * rough) * (.82 + .36 * fine);
    return vec3(z, tone, up);
  }
  void main() {
    vec2 u = vP * .5 + .5, e = 1.6 / SIZE; vec3 s = stone(u);
    float dx = stone(u + vec2(e.x, 0.)).x - stone(u - vec2(e.x, 0.)).x, dy = stone(u + vec2(0., e.y)).x - stone(u - vec2(0., e.y)).x;
    gl_FragColor = vec4(.5 - .5 * clamp(vec2(dx, dy) * 1.15, -1., 1.), clamp(s.y * .62, 0., 1.), s.z);
  }`;

/* ==========================================================================
   2 · THE WALL
   ====================================================================== */
const WALL_VERT = `
  varying vec2 vS; varying vec3 vW, vN, vT;
  void main() {
    float th = position.x / ${BEND.toFixed(1)}; vS = position.xy; vN = vec3(-sin(th), 0., cos(th)); vT = vec3(cos(th), 0., sin(th));
    vW = vec3(${BEND.toFixed(1)} * sin(th), ${FLOOR_Y.toFixed(2)} + position.y, ${WALL_Z.toFixed(2)} + ${BEND.toFixed(1)} * (1. - cos(th)));
    gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
  }`;
const WALL_FRAG = `
  uniform sampler2D uStone; uniform vec3 uCol, uWarm; uniform vec4 uMind[${MINDS}]; uniform float uAmt, uFr, uDay, uWord, uTop;
  varying vec2 vS; varying vec3 vW, vN, vT;
  ${LANCET} ${LAMP_GLSL}
  float h2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    float d = lancet(vS); if (d < -.02) discard;
    vec4 t = texture2D(uStone, vS / vec2(${TILE[0].toFixed(1)}, ${TILE[1].toFixed(1)}) + .5); vec2 b = 1. - 2. * t.xy; float tone = t.z / .62, up = t.w;
    /* Round the window the stone is dressed: a band as wide as a letter, cut to
       follow it. When the name lights, that band is the N. */
    float aa = fwidth(vS.y), band = 1. - smoothstep(uFr - .004, uFr + .004 + aa, d), along = vS.y < uArch.y ? vS.y : uArch.y + atan(vS.y - uArch.y, abs(vS.x) + uArch.z) * uArch.w;
    float cut = abs(fract(along / .34) - .5) * .34, seam = smoothstep(.004, .012 + aa, .17 - cut) * smoothstep(.002, .012 + aa, abs(d - uFr));
    float id = floor(along / .34) + step(0., vS.x) * 37.;
    vec2 roll = vec2(sign(vS.x), .25) * (smoothstep(uFr * .55, 0., d) - .7 * smoothstep(uFr * .6, uFr, d)) * .75;
    b = mix(b, b * .35 + roll, band); tone = mix(tone, .95 + .28 * h2(vec2(id, 4.)), band); up = mix(up * smoothstep(.0, .03, d - uFr), seam, band);
    vec3 n = normalize(vN * .80 + vT * b.x + vec3(0., b.y, 0.));

    vec3 base = vec3(.42, .45, .56) * tone * (.24 + .76 * up);
    /* Night, from the window: it is behind the wall, so all of it that gets here has
       been off the floor first, and what there is comes from below and the middle. */
    float r = length(vec2(vS.x * .62, vS.y - .1));
    vec3 l = uCol * (.095 + (.36 * max(dot(n, normalize(vec3(-vW.x * .7, .1 - vW.y * .8, 1.2))), 0.)) * exp(-r * .62) + .10 * max(n.y, 0.)) * uDay;
    l += lamps(vW, n);
    /* What he is made of, while it is up there: it is light too. */
    for (int i = 0; i < ${MINDS}; i++) { vec3 L = uMind[i].xyz - vW; float q = dot(L, L); l += mix(uCol, vec3(.7, .85, 1.), .30) * uMind[i].w * max(dot(n, L) / sqrt(q), 0.) / (q + .30); }
    l += uCol * uWord * exp(-pow((vS.y - uTop * .5) / (uTop * .75), 2.)) * (.20 + .22 * max(n.y * .5 + .5, 0.));
    vec3 c = base * l;
    /* up into the dark, and dark where it stands on the floor */
    c *= mix(1., .30, smoothstep(uTop * .95, uTop + 1.6, vS.y)) * mix(.45, 1., smoothstep(0., .22, vS.y)) * smoothstep(${WIDE.toFixed(1)}, ${(WIDE - 1.4).toFixed(1)}, abs(vS.x));
    gl_FragColor = vec4(c * uAmt + (h2(gl_FragCoord.xy) - .5) / 255., uAmt);
  }`;

/* ==========================================================================
   3 · THE CANDLES
   --------------------------------------------------------------------------
   aAt: where the foot of it is. aIs: how tall, how thick, a seed,
   and its place in the order they are lit in.
   ====================================================================== */
const STAND = `
  attribute vec4 aAt, aIs; uniform float uTime, uLit, uDraw;
  /* The ones in the air are never quite still. */
  vec3 foot() { float air = step(1., aAt.y); return aAt.xyz + air * vec3(sin(uTime * .5 + aIs.z * 40.) * .012, sin(uTime * .7 + aIs.z * 70.) * .030, 0.); }
  float flame() { float k = smoothstep(aIs.w, aIs.w + .06, uLit); return k * (1. + 1.1 * exp(-pow((uLit - aIs.w - .06) * 16., 2.)) * step(.05, aIs.w)) * (1. - .72 * uDraw); }`;
const WAX_VERT = `
  ${STAND}
  varying vec3 vN; varying float vY, vTall, vF, vTop, vR;
  void main() {
    vec3 p = position; p.xz *= aIs.y * min(1., flame() * 3.) * (1. + .10 * sin(p.y * 9. + aIs.z * 30.) * step(p.y, .9)); p.y *= aIs.x;
    vN = normal; vY = p.y; vTall = aIs.x; vF = flame(); vTop = normal.y; vR = length(position.xz);
    gl_Position = projectionMatrix * viewMatrix * vec4(foot() + p, 1.);
  }`;
const WAX_FRAG = `
  uniform vec3 uCol, uWarm; uniform float uAmt; varying vec3 vN; varying float vY, vTall, vF, vTop, vR;
  void main() {
    float down = vTall - vY, side = vN.x;
    /* Lit from inside, by its own flame, for as far as wax lets it. */
    vec3 c = vec3(1., .66, .36) * (exp(-down / .050) * .95 + exp(-down / .16) * .34) * vF;
    c += vec3(.90, .84, .76) * (.055 + .10 * max(vN.z, 0.) * (.4 + vF)) ;
    c += uCol * smoothstep(.1, 1., -side) * .22 + uWarm * smoothstep(.1, 1., side) * .12;
    if (vTop > .5) c = mix(vec3(1., .80, .50) * (.25 + .9 * vF), vec3(.20, .10, .05), smoothstep(.28, .10, vR));
    gl_FragColor = vec4(c * uAmt, uAmt);
  }`;
/* A flame is a flat thing that faces us, and as tall as it looks from up here. */
const FLAME_VERT = `
  ${STAND} uniform vec3 uTo;
  varying vec2 vQ; varying float vF, vS, vLong;
  void main() {
    vec3 at = foot(); at.y += aIs.x * SIGN + .012;
    vec4 v = viewMatrix * vec4(at.x, SIGN > 0. ? at.y : 2. * GROUND - at.y - aIs.x * 2., at.z, 1.);
    vec2 up = (viewMatrix * vec4(0., 1., 0., 0.)).xy; vLong = max(length(up), .28);
    vF = flame(); vS = aIs.z; vQ = position.xy * .64;
    v.xy += vQ * vec2(1., SIGN > 0. ? 1. : 2.6); gl_Position = projectionMatrix * v;
  }`;
const FLAME_FRAG = `
  uniform float uAmt, uTime, uDraw; varying vec2 vQ; varying float vF, vS, vLong;
  void main() {
    if (vF < .01) discard;
    float t = uTime * 5. + vS * 60., wag = sin(t) * .5 + sin(t * 1.73 + 1.) * .3, k = vF * (.93 + .07 * sin(t * 1.31));
    float r = length(vQ), fall = smoothstep(.32, .05, r);
    vec3 c = vec3(1., .57, .24) * (exp(-r * 34.) * .36 + exp(-r * 14.) * .13 + exp(-r * 6.5) * .042) * fall * k;
    #ifdef FLAME
    float tall = .066 * vLong * (.90 + .10 * sin(t * .9)) * sqrt(k) * (1. - .4 * uDraw), y = vQ.y / tall, x = (vQ.x - wag * .0045 * y * y) / .0125;
    float w = sqrt(clamp(y, 0., 1.)) * pow(clamp(1. - y, 0., 1.), .72) * 1.75, e = w - abs(x), in_ = smoothstep(-.10, .22, e) * step(0., y) * step(y, 1.);
    c += (mix(vec3(1., .50, .13), vec3(1., .93, .74), smoothstep(.05, .75, e)) * 1.05) * in_ * mix(.55, 1., smoothstep(.0, .28, y));
    #else
    c = vec3(1., .52, .20) * exp(-pow(vQ.x / .022, 2.)) * exp(-pow(vQ.y / .062, 2.)) * .30 * k;
    #endif
    gl_FragColor = vec4(c * uAmt, 0.);
  }`;

const seeded = n => () => (n = (n * 16807) % 2147483647) / 2147483647;
const wallZ = x => WALL_Z + BEND - Math.sqrt(Math.max(0, BEND * BEND - x * x));

export function buildHall(light, room, renderer) {
  const g = new T.Group(), all = [];
  const u = { uCol: room.col, uWarm: room.warm, uArch: room.arch, uTime: room.clock, uAmt: { value: 0 }, uFr: room.frame, uDay: { value: 1 }, uWord: { value: 0 }, uTop: { value: 3 },
    uStone: { value: null }, uLamp: room.lamps, uMind: { value: Array.from({ length: MINDS }, () => new T.Vector4(0, 0, 0, 0)) }, uLit: { value: 0 }, uDraw: { value: 0 }, uTo: { value: new T.Vector3() } };

  /* --- the stone, once --- */
  const size = light ? [1024, 512] : [2048, 1024], map = new T.WebGLRenderTarget(size[0], size[1], { type: T.UnsignedByteType, format: T.RGBAFormat, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, depthBuffer: false });
  map.texture.wrapS = map.texture.wrapT = REPEAT; map.texture.anisotropy = 4;
  {
    const s = new T.Scene(), m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: STONE_FRAG.replace('SIZE', `vec2(${size[0].toFixed(1)}, ${size[1].toFixed(1)})`), depthTest: false, depthWrite: false }));
    m.frustumCulled = false; s.add(m);
    const was = renderer.getRenderTarget(); renderer.setRenderTarget(map); renderer.render(s, new T.PerspectiveCamera()); renderer.setRenderTarget(was); m.geometry.dispose(); m.material.dispose();
  }
  u.uStone.value = map.texture;

  const wall = new T.Mesh(new T.PlaneGeometry(WIDE * 2, TALL, 64, 1), new T.ShaderMaterial({ vertexShader: WALL_VERT, fragmentShader: WALL_FRAG, uniforms: u, ...OVER, transparent: false, depthTest: false }));
  wall.geometry.translate(0, TALL / 2, 0); wall.frustumCulled = false; wall.renderOrder = -22; g.add(wall); all.push(wall);

  /* --- the candles --- */
  const N = light ? 48 : 88, at = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4), is = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4);
  const many = (geo, vert, frag, blend, order) => {
    const G = new T.InstancedBufferGeometry(); G.setIndex(geo.index); G.setAttribute('position', geo.attributes.position); G.setAttribute('normal', geo.attributes.normal); G.setAttribute('aAt', at); G.setAttribute('aIs', is); G.instanceCount = 0;
    const m = new T.Mesh(G, new T.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: u, ...blend, transparent: false, depthTest: false })); m.frustumCulled = false; m.renderOrder = order; g.add(m); all.push(m); return m;
  };
  const stick = new T.CylinderGeometry(1, 1, 1, light ? 12 : 18, 6, false), quad = new T.PlaneGeometry(1, 1), put = (s, on) => s.replace(/SIGN/g, on ? '1.' : '0.').replace(/GROUND/g, FLOOR_Y.toFixed(3));
  stick.translate(0, .5, 0);
  const wet = many(quad, put(FLAME_VERT, false), FLAME_FRAG, GLOW, -13), wax = many(stick, WAX_VERT, WAX_FRAG, OVER, -12), fire = many(quad, put(FLAME_VERT, true), '#define FLAME\n' + FLAME_FRAG, GLOW, -11);
  const lamps = room.lamps.value, lit = lamps.map(() => 0), from = lamps.map(() => 0);

  /* L: { half, top, arch, stack } as the room was laid with, and `gaps`, how far out
     the clumps along the foot of the wall are. `free` says whether a place is in
     front of nothing that has to be read. */
  function place(L, free) {
    const r = seeded(29), C = []; let lamp = 0;
    const clump = (x, z, y, n, tall, wide, order) => {
      const i = lamp++; let top = 0, kept = 0;
      for (let k = 0; k < n; k++) {
        const a = k * 2.4 + r() * .8, q = k ? wide * Math.sqrt((k + .3) / n) : 0, h = tall * (k ? .28 + .62 * r() * (1 - .5 * k / n) : 1); top = Math.max(top, h);
        const at_ = [x + Math.cos(a) * q * 1.5, y, z + Math.sin(a) * q * .7], is_ = [h, .020 + .013 * r(), r(), order[0] + (order[1] - order[0]) * r()];
        if (free(at_[0], y + h, at_[2], true)) { C.push([...at_, 0, ...is_]); kept++; }
      }
      lamps[i].set(x, y + top + .10, z + .06, 0); lit[i] = .098 * Math.sqrt(lerp(n * .3, n, kept / n)); from[i] = (order[0] + order[1]) / 2;
    };
    const w = L.half, n = light ? .6 : 1, c = v => Math.max(2, Math.round(v * n));
    for (const s of [-1, 1]) {
      const [x0, x1, x2] = L.stack ? [1.02, 1.5, 1.9] : L.gaps;
      clump(s * x0, wallZ(x0) + .30, FLOOR_Y, c(7), L.stack ? .46 : .38, .17, [0, .30]);
      if (!L.stack) clump(s * x1, wallZ(x1) + .34, FLOOR_Y, c(6), .32, .16, [.10, .55]);
      clump(s * x2, wallZ(x2) + .30, FLOOR_Y, c(8), .44, .20, [.35, .85]);
    }
    /* Twelve on the step round him, one to the hour. They light the way round that the
       hands went, while the hat is still on its way down. */
    /* Twelve, but none behind words: on a phone the two in front of him, on a tablet two at each side. */
    for (let k = 0; k < 12; k++) { const a = (k + .5) / 12 * Math.PI * 2; if (L.stack ? k === 5 || k === 6 : !free(Math.sin(a) * 1.45, FLOOR_Y + .20, -Math.cos(a) * 1.45, true)) continue; C.push([Math.sin(a) * 1.45, FLOOR_Y + .065, -Math.cos(a) * 1.45, 0, lerp(.07, .15, r()), .022 + .006 * r(), r(), .02 + k * .030]); }
    for (const s of [-1, 1]) { const i = lamp++; lamps[i].set(s * 1.38, .22, .15, 0); lit[i] = .095; from[i] = s > 0 ? .10 : .26; }
    /* In the air: high, and thinning out toward him. */
    const up = L.stack ? 7 : c(17);
    for (const s of [-1, 1]) {
      let X = 0, Y = 0, Z = 0;
      for (let k = 0; k < up; k++) {
        let x, y, z, n_ = 0;
        /* Not in front of anything that has to be read. */
        do {
          const f = (k + .2 + .6 * r()) / up; x = s * lerp(L.stack ? .62 : 1.10, w * (L.stack ? 1.0 : 1.12), Math.pow(f, .86)); z = Math.max(wallZ(Math.abs(x)) + .25, lerp(-1.75, -.35, r()));
          y = FLOOR_Y + (L.stack ? L.arch + lerp(-.30, .62, r()) : L.top + lerp(-.10, .70, r()) - .05 * Math.abs(z - WALL_Z));
        } while (!free(x, y, z) && ++n_ < 12);
        if (n_ > 11) continue;
        C.push([x, y, z, 0, lerp(.13, .24, r()), .017 + .008 * r(), r(), lerp(.05, .95, r())]); X += x; Y += y; Z += z;
      }
      const i = lamp++; lamps[i].set(X / up, Y / up + .1, Z / up, 0); lit[i] = .135; from[i] = .4;
    }
    for (let i = lamp; i < LAMPS; i++) { lamps[i].set(0, -9, 0, 0); lit[i] = 0; }
    /* Far ones first: they are drawn in this order, and nothing else sorts them. */
    C.sort((a, b) => a[2] - b[2]); C.length = Math.min(C.length, N);
    C.forEach((c_, i) => { at.array.set(c_.slice(0, 4), i * 4); is.array.set(c_.slice(4), i * 4); }); at.needsUpdate = is.needsUpdate = true;
    for (const m of [wet, wax, fire]) m.geometry.instanceCount = C.length;
    u.uTop.value = L.stack ? L.arch + 1.2 : L.top;
  }

  /* o: { amt, lit, draw, day, word, t, still } */
  function pose(o) {
    u.uAmt.value = o.amt; u.uLit.value = o.lit; u.uDraw.value = o.draw; u.uDay.value = o.day; u.uWord.value = o.word;
    lamps.forEach((l, i) => { const f = o.still ? 1 : .95 + .05 * Math.sin(o.t * 7.1 + i * 2.7) * Math.sin(o.t * 3.3 + i); l.w = lit[i] * f * clamp01((o.lit - from[i] * .75) / .28) * (1 - .72 * o.draw) * o.gain; });
  }
  return { g, all, minds: u.uMind.value, place, pose };
}
