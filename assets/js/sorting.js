/* ============================================================================
   The Sorting — the first stop in Outside Work, and what comes out of it.

   The page opens on a man at a desk, seen from behind. When the film pulls back
   out, his chair is empty. This is where he went.

   A thread leaves the clock at five: the part of the day that is his. It winds
   up round him and the hat eats it, which is how the hat finds out. The room has
   one tall window in it and he has been in front of it all along. The hat tries
   three names round that window and none of them fits; the fourth has an N in the
   middle, and the window is the N. Then wings open at his back, close round him,
   and what opens on the other side is a Patronus. It flies ahead of the reader
   with the thread for a tail, climbs round each figure, and the figure is there
   when it has passed.

   What this file owns: one transparent WebGL canvas over .lw-world, and the few
   words that have to stick to things inside it. What it does not own: the
   camera, the blocks or the loop. outside.js has those, and calls frame() once
   per frame with where everything is, so the 3D can never disagree with the
   world it stands in.

     sorting-room.js    the window, the names and the floor
     sorting-wings.js   the feathers, his and the Patronus's
     sorting-clock.js   the clock, in the two cuts that open on one
     sorting-hall.js    the candles, and
     sorting-mind.js    what the hat finds: both only in the cut called hat
     sorting-kit.js     what all of them share

   Loaded by outside.js with import() when the section comes near. If it never
   arrives (no WebGL, blocked, slow) every stop still stands: the markup already
   reads "I'm a Ravenclaw" and outside.js leaves a still picture there.

   The first version of this, with the sorting as the last stop and beside its
   copy, is sorting.v1.js, and outside-work-v1.html still runs it.
   ========================================================================== */

import { T, clamp01, lerp, ramp, ss, follow, GLOW, OVER, NOISE } from './sorting-kit.js';
import { buildRoom, onWall, DAIS, WALL_Z, FLOOR_Y } from './sorting-room.js';
import { buildWings, buildDust } from './sorting-wings.js';

const V3 = T.Vector3;
const clamp = (v, m) => (v < -m ? -m : v > m ? m : v);

/* ==========================================================================
   1 · THE SCRIPT
   --------------------------------------------------------------------------
   `q` is the stop's own dwell, 0 to 1, over 280vh. `w` is the way out of it, 0
   to 1, over the 174vh that follow. Everything is placed on those two here, so
   re-timing the scene is editing this block.
   ====================================================================== */
const TRIES = {
  drop:  [.02, .15],          // the hat comes down
  gryffindor: [.17, .30],
  hufflepuff: [.30, .43],
  slytherin:  [.43, .56],
  weigh: [.56, .76],          // it asks about after five
  eat:   [.61, .745],         // and finds out
  shout: .76,                 // and says it. Played from here, not scrubbed
  wings: [.85, .99]           // they open behind him
};
/* And the two cuts that open on a clock instead (`data-lw-cut` on <html>).
   They have one house in them. These are in vh of the section's scroll, because
   what they are placed against is the clock, and it is the scroll that turns it.

     window  the clock hangs in the tower's window. At five the shutter at the back
             of it opens on the moon, and we back out past him into the room
     hat     the clock is seen from straight above. At five it is the hat, seen
             from straight above, and it falls. Then it reads him, under its
             breath: three things, one every `each`, from `read`. It takes them
             back in (`gather`), and says what they come to

   The reading has to be read, and a wheel can throw the page past it in a blink. So
   outside.js also has a speed limit (PACE), placed against these numbers.

   `last` is where the stop's dwell ends, and outside.js has to agree with it: 441
   less the SKIP of the cuts.                                                */
const FIVE = 100;
const CUTS = {
  window: { hours: [38, 98], strike: 101, out: [103, 172], works: [102, 136], iron: [128, 160], room: [104, 142], turn: [134, 180],
            drop: [160, 187], thread: [104, 124, 176, 200], ask: 188, eat: [206, 251], shout: 255, wings: [279, 315], last: 321 },
  hat:    { hours: [38, 98], strike: 101, grow: [103, 133], room: [106, 150],
            drop: [131, 172], out: [160, 208], thread: [104, 150, 186, 201], ask: 187, read: 200, each: 12, eat: [200, 250], gather: [250, 258], shout: 259, wings: [281, 315], last: 321 }
};
const onDwell = (C, v) => (v - FIVE) / (C.last - FIVE);
const asQ = C => { const at = v => onDwell(C, v); return { drop: C.drop.map(at), weigh: [at(C.ask), at(C.shout)], eat: C.eat.map(at), shout: at(C.shout), wings: C.wings.map(at), reads: !!C.read }; };
/* Three swallows, as fractions of `eat`: games, photos, memes. */
const BITE = [.24, .52, .80];
/* In the window's cut each of them comes up on the wall as it goes down, and has the room
   to itself until the next. From when, and until when the last does. */
const FOUND = [['games', .05], ['photos', .36], ['memes', .67], ['none', .97]];
/* Nothing in the way out starts or stops on a line. Each of these is under way
   before the one above it has finished. */
const W = {
  close: [.02, .49],          // the wings come round him, and we go in with them
  dark:  [.34, .52],          // and the light goes with them, from the edges in
  swap:  .52,                 // full cover: one world goes, the next is there
  open:  [.54, .97],          // it clears, outward from where the bird is
  clear: .93                  // and past here the words are on top again
};
/* outside.js moves its own things on these two. */
export const SWAP = W.swap;

/* light: the colour of the window, and of him along his left edge. warm: the
   one on his right. `none` is the blue that was behind the monitor in the first
   frame of the page. */
const HOUSE = {
  none:       { light: [.34, .50, 1.0],  warm: [1.0, .46, .22] },
  gryffindor: { light: [1.0, .17, .10],  warm: [1.0, .62, .18] },
  hufflepuff: { light: [1.0, .66, .12],  warm: [1.0, .84, .40] },
  slytherin:  { light: [.12, .88, .40],  warm: [.70, .95, .80] },
  ravenclaw:  { light: [.20, .42, 1.0],  warm: [1.0, .60, .28] },
  games:      { light: [.13, .92, .42],  warm: [.55, 1.0, .72] },
  photos:     { light: [1.0, .60, .13],  warm: [1.0, .84, .52] },
  memes:      { light: [1.0, .22, .56],  warm: [1.0, .62, .30] }
};
const houseAt = (q, Q) => !Q.gryffindor ? (q >= Q.shout ? 'ravenclaw' : Q.reads ? 'none' : FOUND.reduce((id, [f, from]) => ramp(q, Q.eat[0], Q.eat[1]) > from ? f : id, 'none')) :
  q < Q.gryffindor[0] ? 'none' : q < Q.gryffindor[1] ? 'gryffindor' :
  q < Q.hufflepuff[1] ? 'hufflepuff' : q < Q.slytherin[1] ? 'slytherin' :
  q < Q.shout ? 'none' : 'ravenclaw';

/* ==========================================================================
   2 · SHADERS
   ====================================================================== */

/* The thread is a ribbon, expanded in screen space so it is N pixels wide at any
   depth, with a hot core and a soft skirt. That skirt is the bloom. There is no
   post-processing pass. */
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

const THREAD_VERT = RIBBON_VERT.replace(/UEPS/g, '0.').replace('PLACE', `
  uniform vec3 uEnd, uBegin; uniform vec2 uPin; uniform float uLaid, uRoot;
  vec3 place(vec3 t, float u) {
    /* Never quite still, but pinned where it is held: the hat's lip, or the
       eagle's tail. And while it is still lying on the clock. */
    float held = smoothstep(uPin.x, uPin.y, u), loose = (1. - held) * smoothstep(uLaid, uLaid + .04, u);
    /* And held at the other end too, when what it comes out of moves. */
    float root = uRoot > 0. ? 1. - smoothstep(0., uRoot, u) : 0.; loose *= 1. - root;
    t.y += sin(t.x * .011 + uTime * 1.1) * 5. * loose;
    t.x += cos(t.y * .013 - uTime * .9) * 4. * loose;
    return t + uEnd * held + uBegin * root;
  }`);

const THREAD_FRAG = `
  uniform float uTime, uHead, uTail, uFade, uLong, uFrom, uTie; uniform vec3 uHot;
  varying float vSide; varying float vU; varying float vA; varying float vTint; varying float vSeed;
  void main() {
    if (vU > uHead || vU < uTail) discard;
    float v = abs(vSide), back = uHead - vU;
    float fade = smoothstep(uLong, uLong * .55, back) * smoothstep(uTail, uTail + .004, vU);
    fade *= mix(uTie, 1., smoothstep(uFrom - .02, uFrom + .01, vU));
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

/* Between the two worlds. The dark comes in from the edges and closes on him;
   what is left in the middle is the light the Patronus is made of; and it clears
   outward from wherever the bird has got to. There is no edge in it anywhere:
   both ways it is smoke, and more than half a window deep. */
const VEIL_FRAG = `
  uniform float uShut, uOpen, uTime, uAsp, uGlow; uniform vec2 uAt; varying vec2 vP;
  float h2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.);
    return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); }
  float smoke(vec2 p) { return n2(p) * .56 + n2(mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3) * .29 + n2(mat2(1.12, 3.84, -3.84, 1.12) * p + 3.1) * .15; }
  void main() {
    vec2 p = vec2(vP.x * uAsp, vP.y), d = p - uAt; float r = length(d), far = length(vec2(uAsp, 1.)) + .4;
    /* smoke, folded once by itself, turning slowly round the light */
    float s1 = smoke(p * 1.05 + vec2(uTime * .05, -uTime * .07)), f = smoke(p * 1.35 + 1.5 * vec2(s1, s1 * .6 + .3) - vec2(uTime * .03, uTime * .05));
    float w = 1.7, R = mix(far + .3, -w - .4, uShut);
    float a = smoothstep(R, R + w, r + (f - .5) * .75);
    float w2 = 1.55, R2 = mix(-w2 - .35, far + .3, uOpen), keep = smoothstep(R2, R2 + w2, r + (f - .5) * .62);
    float A = a * keep;
    vec3 c = vec3(.010, .016, .046) + vec3(.030, .058, .170) * f * f * 1.7;
    float g = exp(-r * r * 1.5) * .55 + exp(-r * r * 9.) * .75;
    c += (vec3(.13, .24, .62) * (.35 + 1.1 * f) + vec3(.24, .30, .34) * exp(-r * r * 14.)) * g * uGlow;
    /* lit where it is thin */
    vec3 rim = vec3(.10, .19, .50) * keep * (1. - keep) * 4. * (.25 + f) * .55 * smoothstep(0., .12, uOpen);
    gl_FragColor = vec4(c * A + rim * a + (h2(gl_FragCoord.xy) - .5) / 255. * A, A);
  }`;
const VEIL_VERT = `varying vec2 vP; void main() { vP = position.xy; gl_Position = vec4(position.xy, 0., 1.); }`;

/* A figure before it is there: its outline and its brightest lines in the
   Patronus's light, given up from the feet as it climbs. outside.js masks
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

/* ==========================================================================
   4 · THE FIGURE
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
const _q = new T.Quaternion(), _q2 = new T.Quaternion(), _q3 = new T.Quaternion(), _ax = new V3();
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
        .replace('#include <common>', '#include <common>\nuniform vec3 uRimL, uRimR, uTopL, uTone; uniform float uRim, uEdge, uWear, uFill; varying vec3 vHat, vAt;')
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
          /* In a room with candles in it cloth is cloth, and not a hole. Not his face:
             that is under the brim, and stays there. */
          if (uFill > 0.) {
            float under = uWear * smoothstep(.24, .12, length(vHat.xz)) * smoothstep(-.34, -.22, vHat.y);
            float a = smoothstep(-.35, 1., dot(normal, normalize(vec3(.72, .30, .50)))), b = smoothstep(-.35, 1., dot(normal, normalize(vec3(-.80, .10, .42)))), low = smoothstep(.2, 1., -normal.y) * .3;
            outgoingLight += (uTone * 5.5 + .004) * uFill * (uRimR * (a * a + low) * 1.10 + (uRimR * .30 + uRimL * .55) * b * b * .80) * lap * mix(1., .10, under);
          }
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
   5 · THE HAT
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

/* In the cut where the clock is what it was all along: it comes over the dial from
   the tip, which is the hour hand, down the cone and out along the brim to the rim
   of the clock, and where it is just arriving it is still hot. */
const GROW = `
  /* Its brim is a dozen straight cuts, which nobody sees from the front. From above
     and this close it is an outline, so there it gets a curve drawn just inside. */
  float edge = -1.;
  if (uTrim > 0. && vRaw.y < .09) {
    float a = atan(vRaw.z, vRaw.x), R = uBrim[0].x; for (int i = 1; i < 6; i++) R += uBrim[i].x * cos(a * float(i)) + uBrim[i].y * sin(a * float(i));
    edge = length(vRaw.xz) - R; if (edge > (1. - uTrim) * .06) discard;
  }
  /* And the window is at one end of it. */
  float sun = smoothstep(-.30, .32, dot(vRaw.xz, uSun.xz));
  outgoingLight = mix(outgoingLight, outgoingLight * (.42 + 1.05 * sun) + uRimL * .030 * sun * sun + smoothstep(-.0055, -.0005, edge) * (uRimL * (.02 + .30 * sun * sun) + uRimR * .05) * uRim, uTrim);
  if (uGrow < 1.) {
    float r = length(vRaw.xz), cone = (1. - clamp(vRaw.y / .36, 0., 1.)) * .50, brim = .50 + .42 * smoothstep(.10, .27, r);
    float m = mix(brim, cone, smoothstep(.02, .06, vRaw.y)) + (fbm(vRaw.xz * 34. + vRaw.y * 20.) - .5) * .16, k = uGrow * 1.24 - .10 - m;
    if (k < 0.) discard;
    outgoingLight += vec3(1., .50, .20) * exp(-k * 46.) * 1.5 + vec3(.45, .62, 1.) * exp(-k * 11.) * .10;
  }`;

function buildHat(gltf, uni, rim, grow) {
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
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + HAT_DEFORM + (grow ? 'varying vec3 vRaw;' : ''))
        .replace('#include <begin_vertex>', 'vec3 transformed = hat(position);' + (grow ? 'vRaw = position;' : ''));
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
          ${grow ? GROW : ''}
          #include <opaque_fragment>`);
      if (grow) { Object.assign(sh.uniforms, grow); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGrow, uTrim; uniform vec2 uBrim[6]; uniform vec3 uSun; varying vec3 vRaw;\n' + NOISE); }
    };
    const mesh = new T.Mesh(geo, m); mesh.frustumCulled = false; g.add(mesh);
  });
  return g;
}

/* ==========================================================================
   6 · MOUNT
   ====================================================================== */
const FOV = 24, DIST = 9, PITCH = 13 * Math.PI / 180, LENS = 2 * Math.tan(FOV * Math.PI / 360);
const CHEST = 1.12;

/* Put together a piece at a time. `breath` lets the page have a turn if it is owed
   one: somebody may well be scrolling through the film above while this goes on.
   `files` are the two models, already on their way. And the graphics driver, which
   is what takes longest on most machines, is told what it will have to compile as
   soon as each thing exists, so it does that beside the rest and not after it. */
export async function mount({ sec, stage, base, stations, light, wake, cut: opens, files = {}, breath = () => {} }) {
  const C = CUTS[opens] || null, Q = C ? asQ(C) : TRIES, reads = !!(C && C.read), HAT_SCALE = C ? 1.20 : 1.40;
  const canvas = document.createElement('canvas');
  canvas.className = 'lw-gl'; canvas.setAttribute('aria-hidden', 'true');
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0, 0); renderer.toneMapping = T.NoToneMapping;

  const loader = new T.GLTFLoader();
  const model = async id => (files[id] ? loader.parseAsync(await files[id], base + 'models/') : loader.loadAsync(base + 'models/' + id + '.glb'));
  const models = Promise.all([model('wizard'), model('hat')]); models.catch(() => {});      // it is waited for, and heard, below
  const [works, halls, head_] = await Promise.all([C && import('./sorting-clock.js'), reads && import('./sorting-hall.js'), reads && import('./sorting-mind.js')]);

  const scene = new T.Scene(), cam = new T.PerspectiveCamera(FOV, 1, .3, 40), rest = cam.clone();
  cam.rotation.set(-PITCH, 0, 0); cam.updateMatrixWorld(true); rest.rotation.set(-PITCH, 0, 0);
  const camUp = new V3(0, Math.cos(PITCH), -Math.sin(PITCH)), camBack = new V3(0, Math.sin(PITCH), Math.cos(PITCH));
  /* Slid, never turned, until the foot of the stool is at (ax, ay) on the page
     and a metre there is ppm pixels. */
  function aim(c, ax, ay, ppm) {
    c.aspect = VW / VH; c.zoom = ppm / (VH / (2 * Math.tan(FOV * Math.PI / 360) * DIST)); c.updateProjectionMatrix();
    c.position.copy(camBack).multiplyScalar(DIST).addScaledVector(camUp, (ay - VH / 2) / ppm); c.position.x = (VW / 2 - ax) / ppm; c.rotation.set(-PITCH, 0, 0);
    c.updateMatrixWorld(true);
  }

  /* The cuts do turn it. Tipped down by `tip`, `far` from a point A, which is at
     (x, y) on the page with a metre there ppm pixels. And the other way round:
     where a camera has a point, so one can be led into another. */
  const _b = new V3(), _u = new V3();
  function shot(c, tip, A, x, y, ppm, far) {
    c.aspect = VW / VH; c.zoom = ppm * LENS * far / VH; c.updateProjectionMatrix(); c.rotation.set(-tip, 0, 0);
    c.position.copy(A).addScaledVector(_b.set(0, Math.sin(tip), Math.cos(tip)), far).addScaledVector(_u.set(0, Math.cos(tip), -Math.sin(tip)), (y - VH / 2) / ppm);
    c.position.x += (VW / 2 - x) / ppm; c.updateMatrixWorld(true);
  }
  function sees(c, tip, A) {
    const far = _b.copy(c.position).sub(A).dot(_u.set(0, Math.sin(tip), Math.cos(tip))), at = toScreen(A, c);
    return { x: at.x, y: at.y, far, ppm: c.zoom * VH / (LENS * far) };
  }
  const lead = (c, a, b, tipA, tipB, A, k) => shot(c, lerp(tipA, tipB, k), A, lerp(a.x, b.x, k), lerp(a.y, b.y, k), a.ppm * Math.pow(b.ppm / a.ppm, k), a.far * Math.pow(b.far / a.far, k));

  /* --- light. The hat and the stool take real ones; he takes his edges ------ */
  const rim = { uRimL: { value: new T.Color() }, uRimR: { value: new T.Color() }, uTopL: { value: new T.Color() }, uRim: { value: 1 }, uFill: { value: 0 } };
  const sky = new T.HemisphereLight('#8fa2d8', '#120f1c', .75); scene.add(sky);
  const back = new T.DirectionalLight('#ffffff', 2.4); back.position.set(-2.4, 2.6, -2.2); scene.add(back);
  const side = new T.DirectionalLight('#ffffff', 1.6); side.position.set(2.8, 1.6, -1.2); scene.add(side);
  const face = new T.DirectionalLight('#ffe2c4', 1.15); face.position.set(-1.4, 2.6, 3.0); scene.add(face);

  /* --- the sheet: a plane facing the camera through the foot of the stool, in
     page pixels at the world's own scale, y down. Everything that has to agree
     with the page is placed on it. --- */
  const sheet = new T.Group(); sheet.quaternion.copy(cam.quaternion); scene.add(sheet);
  const prime = o => renderer.compile(o, cam, scene);
  /* The clock first: it is the first thing there is to see, and needs no model. */
  const clock = C ? await works.buildClock({ light, breath, prime }) : null;
  const common = { uRes: { value: new T.Vector2(1, 1) }, uPx: { value: 1 }, uTime: { value: 0 } };

  /* --- the room, and his shadow on the floor of it ---
     All of it is marked solid, though it blends: three draws what is marked
     transparent after everything that is not, whatever its order says, and these
     have to be down before he is. --- */
  const room = buildRoom(light, !!C, reads), hall = reads ? halls.buildHall(light, room) : null; scene.add(room.g);
  if (hall) room.g.add(hall.g);
  prime(room.g); await breath();
  const [manG, hatG] = await models; await breath();
  const flat = { uDark: { value: 0 } };
  const shade = (geo, skin) => {
    const m = new T.MeshBasicMaterial({ color: 0, transparent: false, side: T.DoubleSide, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, depthFunc: T.LessDepth });
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, flat);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vS;')
        .replace('#include <project_vertex>', `
          vec4 wp = modelMatrix * vec4(transformed, 1.);
          /* The window is behind him, so it falls toward the reader. */
          vS = vec2(wp.x * (1. + .10 * wp.y) + .05 * wp.y, wp.z + wp.y * .74);
          vec4 mvPosition = viewMatrix * vec4(vS.x, .002, vS.y, 1.);
          gl_Position = projectionMatrix * mvPosition; gl_Position.z = 0.;`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uDark; varying vec2 vS;')
        .replace('#include <opaque_fragment>', `if (length(vS) > ${(DAIS - .012).toFixed(3)}) discard; gl_FragColor = vec4(0., 0., 0., uDark * smoothstep(1.42, .10, vS.y));`);
    };
    let s;
    if (skin) { s = new T.SkinnedMesh(geo, m); s.bind(skin.skeleton, skin.bindMatrix); s.position.copy(skin.position); s.quaternion.copy(skin.quaternion); s.scale.copy(skin.scale); skin.parent.add(s); }
    else s = new T.Mesh(geo, m);
    s.frustumCulled = false; s.renderOrder = -7; return s;
  };
  /* The shadow uses the depth buffer to lie down only once, however many parts
     of him are over a spot. After it, the buffer is his. */
  const wipe = new T.Mesh(new T.PlaneGeometry(.01, .01), new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false }));
  wipe.frustumCulled = false; wipe.renderOrder = -6; wipe.onAfterRender = () => renderer.clearDepth(); scene.add(wipe);

  /* --- him, his stool, the hat --- */
  const turn = new T.Group(); scene.add(turn);
  const st = stool(); turn.add(st.g);
  const wear = { uHat: { value: new T.Matrix4() }, uWear: { value: 0 } };
  const man = buildMan(manG, { ...rim, ...wear }, shade); turn.add(man.g);
  await breath();
  const hatU = { uJaw: { value: 0 }, uBrow: { value: 0 }, uFlop: { value: 0 }, uSquash: { value: 0 }, uGlow: { value: 0 }, uTip: { value: new T.Vector2() } };
  const grow = C && C.grow ? { uGrow: { value: 0 }, uTrim: { value: 1 }, uSun: { value: new V3() }, uBrim: { value: Array.from({ length: 6 }, () => new T.Vector2()) } } : null;
  const hat = buildHat(hatG, hatU, rim, grow); scene.add(hat);
  /* They come up with the room. Solid things cannot be half there, but these are
     drawn straight onto a canvas that lies on the page, so they can be written to
     it thinner, and it is the page that shows through. */
  const here_ = { value: 0 }, hatHere = C ? { value: 1 } : here_;
  for (const g of [turn, hat]) g.traverse(o => {
    if (!o.isMesh || !o.material.isMeshStandardMaterial || o.material.userData.here) return;
    const m = o.material, was = m.onBeforeCompile; m.userData.here = true;
    m.onBeforeCompile = sh => { was(sh); sh.uniforms.uHere = g === hat ? hatHere : here_;
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uHere;').replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor *= uHere;'); };
    m.customProgramCacheKey = () => 'here' + was + !!grow;
  });
  for (const o of [...hat.children]) hat.add(shade(o.geometry));
  for (const o of [...st.g.children]) { const s = shade(o.geometry); s.position.copy(o.position); s.quaternion.copy(o.quaternion); st.g.add(s); }
  /* Where it sits, held against the head bone so it goes where the head goes. */
  const head = man.bones.Head, B = man.bones, posed = [B.Spine1, B.Spine2, B.Neck, B.Head, B.LeftShoulder, B.RightShoulder];
  man.g.updateMatrixWorld(true);
  const seatM = new T.Matrix4().compose(new V3(.012, 1.252, .052), new T.Quaternion().setFromEuler(new T.Euler(-.08, .03, .035)), new V3(1, 1, 1))
    .premultiply(head.matrixWorld.clone().invert());
  /* The hat's mouth as he sits facing us: where the thread's path ends. */
  const LIP = new V3(.004, .082, .150).multiplyScalar(HAT_SCALE).add(new V3(.012, 1.252, .052));

  /* --- the clock, in the cuts that have one. `rim_` is how wide the hat's brim is
     and `tipAt` where on a dial its tip points, seen from above. --- */
  prime(turn); prime(hat); await breath();
  let brimR = 0, tipAt = 0; const TIP = new V3();
  if (C) {
    scene.add(clock.g); if (opens === 'hat') clock.g.rotation.x = -Math.PI / 2;
    /* The brim is not flat, and parts of it hang through the dial. It is over it. */
    if (opens === 'hat') { const w = wipe.clone(); w.renderOrder = -5; w.onAfterRender = wipe.onAfterRender; scene.add(w); }
    const K = 96, far = new Float32Array(K), TURN = Math.PI * 2; let top = 0, tx = 0, tz = 0, n = 0;
    for (const o of hat.children) {
      if (!o.material.isMeshStandardMaterial) continue;
      const p = o.geometry.attributes.position, ix = o.geometry.index;
      for (let i = 0; i < p.count; i++) top = Math.max(top, p.getY(i));
      for (let i = 0; i < p.count; i++) if (p.getY(i) > top * .93) { tx += p.getX(i); tz += p.getZ(i); n++; }
      /* the outline, as far out as any edge of it goes in each direction */
      for (let i = 0; i < ix.count; i++) {
        const a = ix.getX(i), b = ix.getX(i % 3 === 2 ? i - 2 : i + 1); if (p.getY(a) > .09 || Math.hypot(p.getX(a), p.getZ(a)) < .15) continue;
        for (let j = 0; j < 8; j++) { const x = lerp(p.getX(a), p.getX(b), j / 8), z = lerp(p.getZ(a), p.getZ(b), j / 8), k = Math.floor((Math.atan2(z, x) / TURN + 1) * K) % K; far[k] = Math.max(far[k], Math.hypot(x, z)); }
      }
    }
    brimR = far.reduce((a, b) => a + b) / K * HAT_SCALE; tipAt = Math.atan2(tx / n, -tz / n); TIP.set(tx / n, top * .985, tz / n);
    if (grow) {
      const B_ = grow.uBrim.value, at = a => B_.reduce((r, c, i) => r + c.x * Math.cos(a * i) + c.y * Math.sin(a * i), 0); let over = 0;
      B_.forEach((c, i) => { for (let k = 0; k < K; k++) { const a = (k + .5) / K * TURN; c.x += far[k] * Math.cos(a * i) * (i ? 2 : 1) / K; c.y += far[k] * Math.sin(a * i) * 2 / K; } });
      for (let k = 0; k < K; k++) over = Math.max(over, at((k + .5) / K * TURN) - far[k]);
      B_[0].x -= Math.min(over, .02);
    }
  }

  /* --- the wings at his back, and the bird that leads --- */
  await breath();
  const wings = buildWings({ lite: light }), bird = buildWings({ lite: light, ghost: true });
  wings.back.renderOrder = -2; wings.front.renderOrder = 5; bird.back.renderOrder = 6; bird.body.renderOrder = 7;
  const onWing = r => { const s = r() < .5 ? -1 : 1, a = r(); return [s * (.15 + 1.7 * a), .10 + .5 * a + (r() - .75) * (.5 + .6 * a), (r() - .3) * .5]; };
  const motes = buildDust(light ? 160 : 420, false, onWing), birdMotes = buildDust(light ? 120 : 260, false, onWing), fog = buildDust(light ? 40 : 80, true, onWing);
  /* and in the light of the window, before there are any wings */
  const air = buildDust(light ? 60 : 150, false, r => [(r() - .5) * 3.4, r() * 2.2, -1.8 + r() * 2.6]);
  wings.g.add(motes.m); bird.g.add(birdMotes.m, fog.m); scene.add(air.m);
  motes.m.renderOrder = 6; birdMotes.m.renderOrder = 7; fog.m.renderOrder = 5; air.m.renderOrder = -4;
  motes.u.uDrift.value.set(0, .45, .2); birdMotes.u.uDrift.value.set(0, -.9, 0); fog.u.uDrift.value.set(0, -1.1, 0); air.u.uDrift.value.set(.1, .25, .1);
  wings.g.visible = bird.g.visible = false; scene.add(wings.g, bird.g);

  /* --- what is between the two worlds --- */
  const veil = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ vertexShader: VEIL_VERT, fragmentShader: VEIL_FRAG, uniforms: { uShut: { value: 0 }, uOpen: { value: 0 }, uGlow: { value: 0 }, uTime: common.uTime, uAsp: { value: 1.6 }, uAt: { value: new T.Vector2() } }, ...OVER, depthTest: false }));
  veil.frustumCulled = false; veil.renderOrder = 5.5; veil.visible = false; scene.add(veil);

  /* --- sparks: head of the thread, three knots, the hat's mouth, the bird --- */
  const SP = 9, spG = new T.BufferGeometry();
  const spP = new Float32Array(SP * 3), spS = new Float32Array(SP), spC = new Float32Array(SP * 3);
  spG.setAttribute('position', new T.BufferAttribute(spP, 3)); spG.setAttribute('aSize', new T.BufferAttribute(spS, 1)); spG.setAttribute('aCol', new T.BufferAttribute(spC, 3));
  const sparks = new T.Points(spG, new T.ShaderMaterial({ vertexShader: SPARK_VERT, fragmentShader: SPARK_FRAG, uniforms: { uPx: { value: 1 } }, ...GLOW }));
  sparks.frustumCulled = false; sparks.renderOrder = 5.7; sheet.add(sparks);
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
     second comes out with the Patronus and goes on to the end. Both are laid
     once, in sheet units from the foot of his stool, and only rebuilt when the
     layout changes. The world slides past; a path does not move within it.
     --------------------------------------------------------------------- */
  function strand(width, long, hot) {
    const u = { ...common, uHead: { value: 0 }, uTail: { value: 0 }, uFade: { value: 1 }, uLong: { value: long }, uHot: { value: new T.Color(...hot) }, uEnd: { value: new V3() }, uPin: { value: new T.Vector2(.955, 1) }, uLaid: { value: -1 }, uBegin: { value: new V3() }, uRoot: { value: 0 }, uFrom: { value: 0 }, uTie: { value: 1 } };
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
    /* Points that are already where they belong, as close together as they need to be. */
    o.raw = pts => {
      const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + pts[i].distanceTo(pts[i - 1]));
      o.total = L[L.length - 1]; o.sp = pts; o.n = pts.length - 1; o.uu = L.map(l => l / o.total);
      m.geometry.dispose(); m.geometry = ribbons([{ pts, u: o.uu, w: width, meta: [0, 0, 0, 0] }]);
    };
    const _v = new V3();
    o.on = (x, t, bare) => {
      const f = clamp01(x) * o.n, i = Math.min(o.n - 1, f | 0);
      _v.copy(o.sp[i]).lerp(o.sp[i + 1], f - i); if (bare) return _v;
      const held = ss(x, u.uPin.value.x, u.uPin.value.y), X = _v.x, loose = (1 - held) * ss(x, u.uLaid.value, u.uLaid.value + .04);
      _v.y += Math.sin(X * .011 + t * 1.1) * 5 * loose; _v.x += Math.cos(_v.y * .013 - t * .9) * 4 * loose;
      return _v.addScaledVector(u.uEnd.value, held);
    };
    return o;
  }
  const inn = strand(7, .62, [1, .62, .30]), outT = strand(7, .34, [.70, .88, 1]);
  /* What it finds in him: each a length of the same thread, and a drawing at the end
     of it. `from` is how far along the drawing starts. */
  const minds = reads ? head_.MIND.map(m => { const o = strand(4.2, 50, [1, .80, .56]); o.id = m.id; o.pic = head_.trace(m.draw(), .010); o.u.uPin.value.set(2, 3); o.m.renderOrder = 3; o.p = o.head = 0; return o; }) : [];
  outT.m.renderOrder = 5.6;
  let key = '', coil = [0, 1], mark = {}, five = 0;
  prime(wings.g); prime(bird.g); prime(sheet); await breath();

  function lay(s, M) {
    const k = [s.spacing, s.phone, s.clock.x | 0, s.clock.y | 0, s.off.x | 0, s.off.y | 0, M | 0, C && [dial.r, dial.at.y].map(v => v.toFixed(3))].join();
    if (k === key) return; key = k;
    const P = (x, y, z) => new V3(x, y, z);

    /* In. It starts lying on the clock, at five, runs down to the floor, and
       goes nearly three times round him from the boots to the collar, the way it
       was already going. */
    const cx = s.clock.x, cy = s.clock.y;
    let pts = C ? [] : [P(cx, cy, 0), P(cx + 6, cy - 50, 10), P(lerp(cx, -.92 * M, .62) + 8, lerp(cy, .24 * M, .66), 60), P(-.86 * M, .20 * M, .20 * M)];
    if (C) {
      /* Or it is the day itself: it lies round the dial behind the hour hand, from
         nine to five, and at five it goes on from there, the way it was going. */
      const D = [9 / 12, 17 / 12].map(h => h * Math.PI * 2), n = 26;
      for (let i = 0; i <= n; i++) pts.push(toSheet(onDial(lerp(D[0], D[1], i / n), works.DAY_R, .125)));
      if (opens === 'window') pts.push(toSheet(onDial(D[1] + .34, 1.0, .42)), toSheet(_p.set(-.52, lerp(dial.at.y, .3, .78), -1.35)), toSheet(_p.set(-1.0, .36, -.36)), P(-.86 * M, .20 * M, .20 * M));
      else for (let i = 1; i <= 30; i++) { const u = i / 30, a = D[1] + u * 1.5 * Math.PI * 2, r = lerp(works.DAY_R * dial.r, .66, ss(u, 0, .8)); pts.push(toSheet(_p.set(Math.sin(a) * r, lerp(dial.at.y, .06, Math.pow(u, 1.15)), -Math.cos(a) * r + .12 * u))); }
      five = n;
    }
    const c0 = pts.length, N = 44;
    if (opens === 'hat') for (let i = 1; i <= N; i++) {
      const u = i / N, a = (17 / 12 + 1.5 + 2.70 * u) * Math.PI * 2, r = lerp(.64, .40, u);
      pts.push(toSheet(_p.set(Math.sin(a) * r, .06 + 1.02 * u, -Math.cos(a) * r + .14 * (1 - u))));
    } else for (let i = 0; i <= N; i++) {
      const u = i / N, a = .7 - u * 2.81 * Math.PI * 2, r = lerp(.60, .40, u) * M;
      pts.push(P(Math.cos(a + Math.PI / 2) * r, -(.06 + 1.02 * u) * M + Math.sin(a + Math.PI / 2) * r * .23, Math.sin(a + Math.PI / 2) * r + .16 * M * (1 - u)));
    }
    const c1 = pts.length - 1;
    const lip = P(LIP.x * M, -(LIP.y * Math.cos(PITCH) - LIP.z * Math.sin(PITCH)) * M, (LIP.y * Math.sin(PITCH) + LIP.z * Math.cos(PITCH)) * M);
    inn.lip = lip;
    pts.push(P(-.52 * M, lip.y + .16 * M, .34 * M), P(-.24 * M, lip.y + .06 * M, lip.z + .22 * M), lip);
    inn.lay(pts, (s.phone ? 600 : 900) * (C ? 1.5 : 1)); coil = [inn.at(c0), inn.at(c1)];
    if (C) { five = inn.at(five); inn.u.uLaid.value = five; }

    /* On. From the middle of the window and right up against it, where the wings
       closed, away into the picture and round the first figure. The stops are
       closer together on a phone, so it swings out less between them; at the
       desktop's reach it would have to double back. */
    const wide = s.phone ? .55 : 1; pts = []; mark = {};
    stations.forEach((S, i) => {
      const x = (S.t - s.sortT) * s.spacing * s.AX + s.off.x + S.dx, y = (S.t - s.sortT) * s.spacing * s.AY + s.off.y;
      const H = S.h, R = S.r, turns = 1.62, n = 26, x0 = x - R * lerp(1.1, 1.9, (wide - .55) / .45), y0 = y + 70;
      if (!i) pts.push(P(s.mid.x, s.mid.y, 7.35 * M), P(lerp(s.mid.x, x0, .10), lerp(s.mid.y, y0, .06), 5.6 * M), P(lerp(s.mid.x, x0, .52), lerp(s.mid.y, y0, .42), 2.9 * M), P(x0, y0, 200));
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

  /* Where the three things go: small, and round him the way the hands went, from nine
     over the top, so that they come to where its words are. One thread draws all of
     them: the first comes out of the tip, and each after that out of the one before.
     On a phone there is room for one at a time, over his head. */
  const finds = Object.fromEntries([...sec.querySelectorAll('[data-find]')].map(e => [e.dataset.find, e])), tipRest = new V3();
  let seated = '';
  function seat(s) {
    const k = [VW, fitted.h, s.ppm | 0, s.foot | 0, s.ws.toFixed(4)].join(); if (k === seated) return; seated = k;
    const H = fitted.h, stack = room.at.stack, mid = VW / 2, arch = toScreen(archR.set(room.arch.value.x, 0, WALL_Z), rest).x - mid;
    const size = stack ? Math.min(VW * .27, H * .112) : Math.max(58, Math.min(H * .140, 132)), boxes = [];
    const slot = stack ? minds.map(() => [mid, H * .174]) : [[mid - arch - size * 1.30, H * .425], [mid - arch - size * .62, H * .225], [mid + arch + size * .62, H * .225]];
    const P = (x, y, z) => new V3((x - mid) / s.ws, (y - s.foot) / s.ws, z || 0); let end = null;
    tipRest.copy(toSheet(_p.copy(TIP).multiplyScalar(HAT_SCALE).add(_s.set(.012, 1.252, .052))));
    minds.forEach((o, i) => {
      const [x, y] = slot[i], pic = o.pic.map(([a, b]) => P(x + a * size, y + b * size)), S = pic[0], first = stack || !i, A = first ? tipRest : end, D = S.clone().sub(A);
      const pts = first ? [A.clone(), new V3(A.x + Math.sign(D.x || 1) * .03 * M, A.y - .07 * M, A.z), A.clone().lerp(S, .55).add(new V3(0, (stack ? 0 : -.09) * M, 0)), S]
        : [A.clone(), A.clone().lerp(S, .5).add(new V3(D.y * -.10, D.x * -.10, 0)), S];
      const tie = new T.CatmullRomCurve3(pts, false, 'centripetal'), n = Math.max(4, Math.ceil(tie.getLength() / (size * .012 / s.ws)));
      o.raw([...tie.getSpacedPoints(n), ...pic.slice(1)]); end = pic[pic.length - 1];
      o.from = o.uu[n]; o.u.uFrom.value = o.from; o.u.uRoot.value = first ? o.from * .7 : 0;
      boxes.push([x - size * .6, y - size * .6, x + size * .6, y + size * .6]);
    });
    lines.look.style.maxWidth = (stack ? VW * .88 : Math.max(150, mid - arch - size * .25 - 24)).toFixed(0) + 'px';
    /* No candle in front of those, or of what it says, or of "I'm a". */
    const I = toScreen(room.at.left, rest); boxes.push([I.x - 8, I.y - VW * .045, I.x + VW * .08, I.y]);
    boxes.push(stack ? [0, H * .115, VW, H * .285] : [mid + arch, H * .34, mid + arch + H * .75, H * .55]);
    hall.place({ half: fitted.half, top: fitted.top, arch: fitted.arch, stack },
      (x, y, z, stands) => { const p = toScreen(_s.set(x, y, z), rest), m = (stands ? 0 : .06) * s.ppm; return !boxes.some(b => p.x > b[0] - m && p.x < b[2] + m && p.y > b[1] - m && p.y - (stands ? .08 : .24) * s.ppm < b[3]); });
  }

  /* Scroll to thread, as keys of [progress, how far along]. A curve through them
     that never doubles back and never stops at one just because it is a key. */
  function keyed(K, p) {
    const n = K.length - 1; if (p <= K[0][0]) return K[0][1]; if (p >= K[n][0]) return K[n][1];
    let i = 0; while (p > K[i + 1][0]) i++;
    const m = j => (K[j + 1][1] - K[j][1]) / (K[j + 1][0] - K[j][0]);
    const tan = j => { if (!j || j === n) return 0; const a = m(j - 1), b = m(j); return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
    const h = K[i + 1][0] - K[i][0], t = (p - K[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return K[i][1] * (2 * t3 - 3 * t2 + 1) + tan(i) * h * (t3 - 2 * t2 + t) + K[i + 1][1] * (3 * t2 - 2 * t3) + tan(i + 1) * h * (t3 - t2);
  }
  const headIn = s => {
    if (C) return s.v < FIVE ? five * (cur.hrs - 9) / 8 : keyed([[FIVE, five], [C.thread[1], coil[0]], [C.thread[2], coil[1]], [C.thread[3], 1]], s.v);
    const at = k => lerp(s.sortP[0], s.sortP[1], k); return keyed([[s.clockP, 0], [s.sortP[0] - .004, coil[0]], [at(.15), lerp(coil[0], coil[1], .34)], [at(Q.weigh[0] - .01), coil[1]], [at(Q.eat[0] - .005), 1]], s.p); };
  function headOut(s) {
    const K = [[lerp(s.sortP[1], stations[0].p[0], W.swap - .02), 0]];
    stations.forEach((S, i) => {
      const [a, b] = mark[S.id], [p0, p1] = S.p;
      K.push([p0 - (i ? .011 : .006), a], [p0 + .013, lerp(a, b, .62)], [lerp(p0, p1, .66), b], [p1 - .002, b + .001]);
    });
    K.push([s.endP, 1]); return keyed(K, s.p);
  }

  /* ------------------------------------------------------------------------
     STATE
     --------------------------------------------------------------------- */
  let dpr = 1, VW = 0, VH = 0, last = 0, M = 1, U = 1, fitted = null;
  const cur = { hrs: 9, q: 0, head: 0, out: 0, light: [...HOUSE.none.light], warm: [...HOUSE.none.warm], push: 1, px: 0,
    cast: 0, jaw: 0, brow: 0, tipX: 0, tipVX: 0, tipZ: 0, tipVZ: 0, yaw: Math.PI, lean: 0, land: 0, clip: 0, hov: 0, beat: 0, turn: 0 };
  let talkT = -10, talkFor = 0, shoutT = -1, lastHouse = 'none', verdict = 0;
  let mx = 0, my = 0;
  addEventListener('pointermove', e => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  const prevYaw = { v: Math.PI, y: 0 };
  const hoverP = new V3(), hoverQ = new T.Quaternion(), landP = new V3(), landQ = new T.Quaternion(), _m = new T.Matrix4(), _s = new V3(), _e = new T.Euler(), _p = new V3();
  const mouth = new V3(), out = { hat: { x: 0, y: 0, r: 0 }, foot: 0, knots: [], reveal: {}, front: false, hrs: 9 };

  /* How finely it is drawn: as finely as the screen, up to a point, and up to so
     many pixels in all. */
  let ease = 1;
  function size() {
    VW = innerWidth; VH = innerHeight;
    dpr = Math.min(devicePixelRatio || 1, light ? 1.6 : 1.75); dpr = Math.max(Math.min(dpr, .8), Math.min(dpr, Math.sqrt(3.9e6 / (VW * VH))) * ease);
    renderer.setPixelRatio(dpr); renderer.setSize(VW, VH, false);
    common.uRes.value.set(VW, VH); veil.material.uniforms.uAsp.value = VW / VH;
  }
  size();

  const toScreen = (v, c = cam) => { _p.copy(v).project(c); return { x: (_p.x + 1) / 2 * VW, y: (1 - _p.y) / 2 * VH }; };
  const toSheet = v => sheet.worldToLocal(v.clone());

  /* And if this machine cannot keep up with that, less finely. Nobody can see a
     fifth fewer pixels in something that moves, and everybody can see it stutter.
     It goes by the middle one of forty frames, or of a second and a half of them, so
     that one slow one means nothing, and if it is no quicker for it then it is not the
     drawing that is slow (a phone saving its battery, say), and it is put back and
     left alone. */
  const beats = [], best = { ease: 1, mid: 0, goes: 0 }; let beatT = 0, beatsT = 0, settled = false;
  function keepUp(now) {
    const gap = now - beatT; beatT = now; if (settled || gap > 800 || !cur.any) { beats.length = beatsT = 0; return; }
    beatsT += gap; if (beats.push(gap) < 40 && (beatsT < 1400 || beats.length < 6)) return;
    const mid = beats.sort((a, b) => a - b)[beats.length >> 1]; beats.length = beatsT = 0;
    if (mid <= 21) { best.mid = 0; return; }
    /* A screen shows a frame or waits for the next one, so a step that was half of
       what it needed shows nothing. It gets two before it is told off. */
    if (!best.mid || mid < best.mid * .92) { best.ease = ease; best.mid = mid; best.goes = 0; } else best.goes++;
    settled = best.goes > 1 || ease < .5; ease = settled ? best.ease : ease * .82; size();
  }

  /* The names are laid to the window: as far along the wall as it can see and as
     far up. Measuring that many letters takes a moment, so it is done when the
     window changes, and not when a phone's address bar comes and goes. */
  function fit(s) {
    if (fitted && fitted.w === VW && (s.phone ? Math.abs(fitted.h - VH) < 170 : fitted.h === VH)) return;
    fitted = { w: VW, h: VH }; aim(rest, VW / 2, s.foot, s.ppm);
    const stack = VW / VH < 1.2, at = (a, y) => toScreen(onWall(a, y), rest);
    const most = (ok, lo, hi) => { for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (ok(m)) lo = m; else hi = m; } return lo; };
    const edge = VW - (s.phone ? 12 : VW * .032);
    room.lay(Object.assign(fitted, { stack, half: most(a => Math.max(at(a, 0).x, at(a, 1.9).x) < edge, .5, 5.5),
      arch: most(h => at(0, h).y > VH * (stack ? .285 : .112), .5, 4), top: most(h => at(0, h).y > (stack ? Math.max(VH * .125, 104) : VH * .178), .5, 4) }));
    const l = toScreen(room.at.left, rest); ima.style.left = l.x.toFixed(1) + 'px'; ima.style.top = l.y.toFixed(1) + 'px';
  }

  /* ------------------------------------------------------------------------
     FRAME
     s: { now, still, phone, ws, spacing, AX, AY, p, q, near, w, ax, ay, foot,
          ppm, sortT, sortP, clockP, endP, clock, off, mid, figures }
     ppm: page pixels to a metre at the stool. foot: where that is, down the
     window, when he is in the middle of it.
     --------------------------------------------------------------------- */
  function frame(s) {
    const t = s.still ? 4 : s.now / 1000, dt = s.still ? 1 : Math.min(.05, Math.max(.001, t - last)); last = t;
    if (C) s.v = s.p * s.travel;
    if (!s.still) keepUp(s.now);
    const here = s.near > -.50 && s.w < W.swap && (!C || s.seen), shut = here ? ss(s.w, W.close[0], W.close[1]) : 0, idle = s.still ? 0 : 1;

    /* --- the camera. It travels with the page's own, and near things pass
       faster than far ones without being told to. As the wings close it goes in
       with them, and what it goes in on ends up in the middle of the window,
       which is where the bird will be. --- */
    M = s.ppm / s.ws; U = 1 / M;
    const push = 1 + 1.25 * Math.pow(shut, 1.35), chest = s.ay - CHEST * Math.cos(PITCH) * s.ppm;
    aim(cam, s.ax, lerp(chest, VH / 2, shut) + (s.ay - chest) * push, s.ppm * push);
    const far = C ? cutTo(s) : DIST;
    if (opens === 'window') room.win.material.uniforms.uNear.value = Math.min(1, far / DIST);
    /* And it leans, a hand's breadth, with the pointer. The lens shifts the other
       way, so he stays where he is and it is the room behind him that moves. */
    cur.px = s.still ? 0 : follow(cur.px, here ? mx * .16 * ss(s.near, -.2, 0) * (1 - shut) * far / DIST : 0, 3, dt);
    cam.position.x += cur.px; cam.projectionMatrix.elements[8] -= cam.projectionMatrix.elements[0] * cur.px / far; cam.updateMatrixWorld(true);
    sheet.scale.set(U, -U, U); sheet.updateMatrixWorld(true);
    lay(s, M); if (s.near > -1.2) { fit(s); if (reads) seat(s); }
    common.uTime.value = t; common.uPx.value = Math.max(.8, s.ws * 1.3);
    sparks.material.uniforms.uPx.value = dpr * px(s);

    /* --- progress --- */
    cur.q = s.still ? s.q : follow(cur.q, s.q, 9, dt);
    const q = cur.q;
    turn.visible = hat.visible = room.g.visible = wipe.visible = air.m.visible = here;
    if (grow) { hat.visible = here && s.v > C.grow[0]; turn.visible = here && s.v > C.grow[1] + 9; }
    if (C && s.v < C.strike - 1) room.g.visible = air.m.visible = false;
    if (opens === 'window') { turn.visible = here && s.v > C.strike + 10; hat.visible = here && s.v > C.out[1] - 30; }

    /* The verdict plays on its own clock once the scroll has reached it: a
       shout that waits for the scrollbar is not a shout. Scrolling back past
       it takes it back, quickly. */
    const said = s.q >= Q.shout || s.w > 0;
    if (said && shoutT < 0) shoutT = t;
    if (!said) shoutT = -1;
    verdict = s.still ? (said ? 1 : 0) : said ? Math.min(1, verdict + dt / 1.25) : Math.max(0, verdict - dt / .4);
    const since = shoutT < 0 ? 99 : s.still ? 5 : t - shoutT;

    const house = houseAt(said ? 1 : s.near < -.35 ? 0 : s.q, Q);
    if (house !== lastHouse) { lastHouse = house; talkT = t; talkFor = house === 'ravenclaw' ? .9 : house === 'none' ? 1.2 : 1.5; }
    const G = HOUSE[house], rate = house === 'ravenclaw' ? 7 : 4.5;
    for (let i = 0; i < 3; i++) { cur.light[i] = follow(cur.light[i], G.light[i], rate, dt); cur.warm[i] = follow(cur.warm[i], G.warm[i], rate, dt); }
    cur.cast = follow(cur.cast, house === 'none' ? 0 : 1, 5, dt);

    /* --- the thread, in --- */
    const hTo = headIn(s);
    cur.head = Math.abs(hTo - cur.head) > .6 || (C && s.v < FIVE) ? hTo : follow(cur.head, hTo, 7, dt);
    const pull = ramp(q, Q.eat[0], Q.eat[1]), slurp = pull > 0 && pull < 1 ? (reads ? .4 : 1) : 0;
    inn.u.uHead.value = cur.head; inn.u.uTail.value = lerp(C ? (s.v < FIVE ? -1 : coil[0] * ss(s.v, C.thread[0], C.thread[1] + 34)) : cur.head > .97 ? .38 : -1, 1, pull);
    inn.m.visible = cur.head > .0005 && pull < 1 && !said && s.near > -1.6;

    if (reads) {
      /* How far it is with each of the three, and how sure that makes it. */
      const v = mind.v = FIVE + q * (C.last - FIVE); mind.now = -1; mind.sure = 0;
      minds.forEach((o, i) => { const a = C.read + C.each * i; o.p = ramp(v, a, a + C.each * .88); if (v > a + 2) mind.now = i; mind.sure += o.p / minds.length; });
      mind.in = ss(v, C.gather[0], C.gather[1]);
      if (mind.now !== mind.was) { mind.was = mind.now; if (mind.now >= 0) { talkT = t; talkFor = .9; } }
    }
    if (here) actors(s, q, t, dt, since, pull, slurp, said, shut, house); else { wings.g.visible = false; if (clock) clock.g.visible = false; }

    /* --- sparks --- */
    const alive = inn.m.visible ? 1 : 0, hp = inn.on(cur.head, t), hero = s.ppm / 270;
    spark(0, hp, 120 * alive * (1 - pull), 1, .74, .48);
    const glow = here ? Math.max(hatU.uJaw.value * .5 * slurp, Math.exp(-Math.pow((since - .28) * 3.2, 2)) * 1.6) : 0;
    if (here) spark(4, toSheet(mouth), 420 * hero / px(s) * s.ws * Math.min(1, glow), .34 * glow, .50 * glow, .85 * glow); else spS[4] = 0;
    hatU.uGlow.value = glow * .9;

    if (reads) recall(s, t, dt, here);
    fly(s, t, dt);
    spG.attributes.position.needsUpdate = spG.attributes.aSize.needsUpdate = spG.attributes.aCol.needsUpdate = true;

    /* --- between the two worlds --- */
    const v = veil.material.uniforms, on = s.w > W.dark[0] && s.w < W.open[1];
    veil.visible = on;
    if (on) {
      v.uShut.value = ramp(s.w, W.dark[0], W.dark[1]); v.uOpen.value = Math.pow(ramp(s.w, W.open[0], W.open[1]), 1.25);
      v.uGlow.value = ss(s.w, .34, .54) * (1 - .55 * ss(s.w, .60, .90));
      /* It closes on the middle of him and opens round the bird. */
      const c = bird.g.visible ? toScreen(bird.g.position) : null, k = c ? ss(s.w, W.swap, W.swap + .16) : 0;
      const x = c ? lerp(VW / 2, c.x, k) : s.ax, y = c ? lerp(VH / 2, c.y, k) : lerp(chest, VH / 2, shut);
      v.uAt.value.set((x / VW * 2 - 1) * VW / VH, 1 - y / VH * 2);
    }
    /* While it is up, it is over everything, the words included. */
    out.front = s.w > W.close[0] + .03 && s.w < W.clear;

    const any = here || inn.m.visible || outT.m.visible || bird.g.visible || on;
    if (any) { if (clock && clock.g.visible) clock.heights(renderer); renderer.render(scene, cam); } else if (cur.any) renderer.clear();
    cur.any = any; out.foot = s.ay;
    words(s, house, here, t, dt, said);
    return out;
  }
  const px = s => Math.max(.62, s.ws);

  /* ------------------------------------------------------------------------
     WHAT IT FINDS
     Out of the tip, and into one drawing after another; and when it has all three,
     back the way it came. None of it is loud: it is thinking.
     --------------------------------------------------------------------- */
  const mind = { v: 0, now: -1, was: -1, sure: 0, in: 0 }, tipNow = new V3();
  function recall(s, t, dt, here) {
    const stack = room.at.stack, last_ = minds.length - 1, step = (C.gather[1] - C.gather[0]) / (minds.length + 1);
    if (here) tipNow.set(TIP.x + hatU.uTip.value.x, TIP.y * (1 - hatU.uSquash.value), TIP.z + hatU.uTip.value.y).applyMatrix4(hat.matrixWorld);
    toLocal.copy(sheet.worldToLocal(tipNow.clone()).sub(tipRest));
    minds.forEach((o, i) => {
      const next = C.read + C.each * (i + 1), g = C.gather[0] + step * (last_ - i), back = Math.max(ss(mind.v, g, g + step * 2), stack && i < last_ ? ss(mind.v, next - 1.5, next + 2) : 0);
      const to = lerp(o.p, ss(o.p, 0, 1), .45) * (1 - back), u = o.u; o.head = s.still ? to : follow(o.head, to, 16, dt);
      const on = here && o.head > .002 && s.w < .02; o.m.visible = on;
      u.uHead.value = o.head; u.uTail.value = -1; u.uBegin.value.copy(toLocal); u.uFade.value = .66; u.uTie.value = lerp(1, stack ? 0 : .30, ss(o.p, .55, 1) * (1 - back));
      const live = on ? (1 - ss(o.p, .94, 1) * (1 - back)) * ss(o.head, 0, .02) : 0; if (live > .01) spark(6 + i, o.on(o.head, t), 62 * live, 1, .84, .62); else spS[6 + i] = 0;
      const say_ = mind.v > C.read + C.each * i + C.each * .30, e = finds[o.id];
      if (e && o.said !== say_) { o.said = say_; e.toggleAttribute('data-on', say_); }
    });
  }
  const toLocal = new V3();

  /* ------------------------------------------------------------------------
     THE CUTS
     Where the clock hangs, and how the camera gets from it to where aim() has
     just put it. Returns how far off what it is looking at is.
     --------------------------------------------------------------------- */
  const dial = { at: new V3(0, 2, 0), r: 1 }, CH = new V3(0, CHEST, 0), OVER_HEAD = 10.5;
  /* A place on it: an angle from twelve, a radius, and how far off its face. */
  function onDial(a, r, z) {
    const x = Math.sin(a) * r * dial.r, y = Math.cos(a) * r * dial.r; z *= dial.r;
    return opens === 'window' ? _p.set(dial.at.x + x, dial.at.y + y, dial.at.z + z).clone() : _p.set(dial.at.x + x, dial.at.y + z, dial.at.z - y).clone();
  }
  const glide = k => k * k * k * (k * (k * 6 - 15) + 10);
  /* While the desk is still going past, so is this: the picture is moved over, and
     not the camera, which stays square in front of it. */
  const pan = s => { if (s.pan.x) cam.projectionMatrix.elements[8] -= s.pan.x / (VW / 2); };
  function cutTo(s) {
    /* In the middle: the title is round it, or over it on a phone. */
    const R = s.dial.r, x = s.dial.x, y = s.dial.y, k = glide(ramp(s.v, C.out[0], C.out[1]));
    if (opens === 'window') {
      fit(s); const a = room.arch.value, near = 2.8; dial.r = a.x * .72 * 1.27; dial.at.set(0, FLOOR_Y + room.win.material.uniforms.uMoon.value, WALL_Z);
      if (k < 1) { const to = sees(cam, PITCH, dial.at); lead(cam, { x, y, ppm: R / dial.r, far: near }, to, 0, PITCH, dial.at, k);
        /* He is sitting between us and the window, and there is only one way back:
           round him. So as it strikes we go well to the left, until he would be out
           of the picture, and he comes into it from the right by himself. The lens
           is shifted to keep the clock where it is. */
        const w = Math.pow(k, .62), by = (w < .5 ? lerp(-1.28 * Math.max(1, VW / VH / 1.78), -.86, ss(w, 0, .5)) : -.86 * Math.sin(Math.PI * w)) * ss(s.v, C.strike - 1, C.strike + 10); cam.position.x += by; cam.projectionMatrix.elements[8] -= cam.projectionMatrix.elements[0] * by / (cam.position.z - dial.at.z); pan(s); cam.updateMatrixWorld(true);
        return lerp(near, DIST, k); }
      return DIST;
    }
    /* From the ceiling: a metre at his head is this many pixels, and the clock is
       as high as it has to be for the brim to be its rim. */
    const ppm = s.phone ? Math.min(VH * .30, VW * .60) : VH * .36, far = ppm * OVER_HEAD * brimR / R;
    dial.r = brimR; dial.at.set(.012, 1.30 + OVER_HEAD - far, .052);
    if (k < 1) {
      const to = sees(cam, PITCH, CH), c = glide(ramp(s.v, C.drop[0] - 14, C.drop[1]));
      shot(cam, Math.PI / 2, dial.at, lerp(x, VW / 2, c), lerp(y, VH * .47, c), R / brimR, far); pan(s);
      if (k > 0) lead(cam, sees(cam, Math.PI / 2, CH), to, Math.PI / 2, PITCH, CH, k);
      return lerp(lerp(far, OVER_HEAD, ramp(s.v, C.drop[0], C.drop[1])), DIST, k);
    }
    return DIST;
  }

  function tell(s, t, dt) {
    const v = s.v, kk = ramp(v, C.hours[0], C.hours[1]), e = kk * kk * (3 - 2 * kk) * 8, f = e % 1;
    /* It goes by the hour: each one is let go of and caught again. */
    const hrs = 9 + (kk >= 1 ? 8 : Math.floor(e) + lerp(f, ss(f, .06, .94), .75));
    cur.hrs = s.still || Math.abs(hrs - cur.hrs) > 4 ? hrs : follow(cur.hrs, hrs, 14, dt);
    clock.g.position.copy(dial.at); clock.g.scale.setScalar(dial.r);
    const strike = Math.exp(-Math.pow((v - C.strike) / 2.4, 2)), o = { hrs: cur.hrs, t, strike, still: s.still, yaw: s.pan.yaw, day: s.pan.day * (1 - .92 * ss(v, C.strike, C.strike + 17)), eye: cam.position };
    if (opens === 'window') {
      const iron = 1 - ss(v, C.iron[0], C.iron[1]);
      Object.assign(o, { apart: ramp(v, C.works[0], C.works[1]), iron, hands: 1 - ss(v, 112, 130), moon: ss(v, C.strike, C.strike + 16) });
    } else {
      const g = ramp(v, C.grow[0], C.grow[1]); grow.uGrow.value = g; grow.uTrim.value = 1 - ss(v, C.out[0], lerp(C.out[0], C.out[1], .6));
      Object.assign(o, { moon: .55 * ss(g, 0, .6), hands: 1 - ss(g, .30, .55), iron: 1 - ss(v, C.grow[1] - 5, C.grow[1] + 9), works: 1 - ss(v, C.grow[1] - 6, C.grow[1] + 6) });
    }
    clock.g.visible = s.v < Math.max(C.iron ? C.iron[1] : 0, C.grow ? C.grow[1] + 9 : 0);
    if (clock.g.visible) clock.pose(o);
    out.hrs = cur.hrs;
  }

  function actors(s, q, t, dt, since, pull, slurp, said, shut, house) {
    const idle = s.still ? 0 : 1, boom = said ? Math.exp(-since * 2.6) : 0;      // the kick, gone in a second
    const open = ss(q, Q.wings[0], Q.wings[1]);

    /* --- he turns to face us --- */
    /* In front of the clock he has his back to us: he is watching it too. */
    const arrive = !C ? ss(s.near, -.62, 0) * .45 + ss(q, 0, Q.gryffindor[0]) * .55 : C.turn ? ss(s.v, C.turn[0], C.turn[1]) : 1;
    const yaw = lerp(Math.PI * 1.04, -.10, arrive);
    if (C) tell(s, t, dt);
    cur.yaw = s.still ? yaw : follow(cur.yaw, yaw, 6, dt);
    turn.rotation.y = cur.yaw;

    /* In the cuts it drops, and what falls gets faster. */
    const landTo = C ? Math.pow(ramp(s.v, C.drop[0], C.drop[1]), 1.7) : ss(q, Q.drop[0], Q.drop[1]); cur.land = landTo;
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
    if (opens === 'window') { hoverP.set(0, landP.y + 1.9, landP.z); hoverQ.setFromEuler(_e.set(.10, .5, -.16)); }
    if (opens === 'hat') { hoverP.copy(dial.at); hoverP.y += .12 * dial.r; hoverQ.setFromEuler(_e.set(0, tipAt - 17 / 12 * Math.PI * 2, 0)); }
    hat.position.copy(hoverP).lerp(landP, C ? landTo : k);
    /* Before it lands it faces the reader, whichever way he is facing. */
    hat.quaternion.copy(hoverQ).slerp(landQ, ss(landTo, .15, .9));
    if (C) { const f = Math.sin(landTo * Math.PI); hat.rotateX(Math.sin(landTo * 9) * .10 * f); hat.rotateZ(Math.sin(landTo * 7 + 1) * .12 * f); }

    /* What is left of the clock is under it, and goes down with it. */
    if (opens === 'hat') clock.g.position.y = hat.position.y - .12 * dial.r;

    /* --- its opinions --- */
    const H = lastHouse, lean = H === 'gryffindor' || H === 'games' ? .11 : H === 'hufflepuff' || H === 'photos' ? -.10 : H === 'slytherin' || H === 'memes' ? .06 : reads && !said && mind.now >= 0 && !mind.in ? (mind.now % 2 ? -.075 : .085) : 0;
    cur.lean = follow(cur.lean, lean * weight, 4, dt);
    hat.rotateZ(cur.lean * .55); hat.rotateY((mx * .12 + Math.sin(t * .5) * .04) * weight * idle);
    hat.rotateZ(Math.sin(t * 31) * (reads ? .5 * mind.in * (said ? 0 : 1) : slurp) * .012 * idle);

    const talk = t - talkT, talking = talk > 0 && talk < talkFor && weight > .5 && !said ? 1 : 0;
    const flap = Math.abs(Math.sin(t * 10.5)) * (.55 + .45 * Math.sin(t * 4.3 + 1)) * Math.min(1, (talkFor - talk) * 5);
    let jaw = talking * flap * .34 + slurp * (.17 + .05 * Math.sin(t * 17));
    if (said) jaw = Math.max(since < 1.5 ? .62 * ss(since, 0, .12) * (1 - ss(since, .95, 1.45)) : 0, .05);
    cur.jaw = s.still ? jaw : follow(cur.jaw, jaw, 26, dt);
    hatU.uJaw.value = cur.jaw;
    const brow = said ? 1 : H === 'slytherin' ? -.9 : talking ? .7 : H === 'none' && q > .6 ? -.8 : .1 + .3 * Math.sin(t * .9);
    cur.brow = follow(cur.brow, brow, 7, dt); hatU.uBrow.value = cur.brow;

    /* A gulp for each mouthful, a squash when it lands, a stretch when it shouts. */
    let gulp = 0; if (!reads) for (const g of C ? FOUND.slice(0, 3).map(f => f[1]) : BITE) gulp += Math.exp(-Math.pow((pull - g) * 16, 2));
    else { for (let i = 0; i < minds.length; i++) gulp += .5 * Math.exp(-Math.pow((mind.v - C.read - C.each * i - 1) / 1.6, 2)); gulp += said ? 0 : 1.5 * mind.in; }
    const thud = Math.exp(-Math.pow((q - Q.drop[1] - .003) * 48, 2)) * weight;
    hatU.uSquash.value = .13 * thud + .07 * gulp - .13 * boom * ss(since, 0, .1);
    hatU.uFlop.value = .018 * thud + .03 * boom + .006 * Math.sin(t * 1.7) * idle + cur.jaw * .03;

    /* The tip is a spring on the end of all that. */
    const yawV = (cur.yaw - prevYaw.v) / dt, yV = (hat.position.y - prevYaw.y) / dt; prevYaw.v = cur.yaw; prevYaw.y = hat.position.y;
    const fx = -yawV * .035 * weight - cur.lean * .32, fz = -yV * (C ? .006 : .05) - boom * .16 + cur.jaw * -.05;
    cur.tipVX += ((fx - cur.tipX) * 70 - cur.tipVX * 5.5) * dt; cur.tipX += cur.tipVX * dt;
    cur.tipVZ += ((fz - cur.tipZ) * 70 - cur.tipVZ * 5.5) * dt; cur.tipZ += cur.tipVZ * dt;
    if (s.still) cur.tipX = cur.tipZ = 0;
    hatU.uTip.value.set(clamp(cur.tipX, .10), clamp(cur.tipZ, .10));
    hat.scale.setScalar(HAT_SCALE * (1 + boom * .08));
    if (grow) grow.uSun.value.set(0, 0, -1).applyQuaternion(_q3.copy(hat.quaternion).invert());
    hat.updateMatrixWorld(true);
    wear.uHat.value.copy(hat.matrixWorld).invert(); wear.uWear.value = landTo > .6 ? 1 : 0;
    mouth.set(.004, .082, .150).applyMatrix4(hat.matrixWorld);

    /* The thread's last inch goes to wherever the mouth is now. */
    const ml = toSheet(mouth); inn.u.uEnd.value.set(ml.x - inn.lip.x, ml.y - inn.lip.y, ml.z - inn.lip.z);

    /* --- light. Down to almost nothing while the hat eats, so that there is
       somewhere for the answer to come up from. --- */
    const L = cur.light, Wm = cur.warm, inL = C ? ss(s.v, C.room[0], C.room[1]) : ss(s.near, -.46, -.08), cast = cur.cast;
    const hush = reads ? 1 - .58 * mind.in * (said ? 1 - ss(since, 0, .20) : 1) : 1 - (C ? .22 * ss(q, onDwell(C, C.shout - 5), Q.shout) : .60) * ss(q, Q.weigh[0], Q.weigh[0] + .05) * (said ? 1 - ss(since, 0, .10) : 1);
    /* What is lit before the room is: the window with the clock in it, the hat. */
    const own = opens === 'window' ? ss(s.v, C.strike, C.strike + 18) : opens === 'hat' ? Math.max(inL, ss(s.v, C.grow[0], C.grow[1])) : inL;
    const lum = own * hush, tl = (a, b) => lerp(a, 1, b);
    rim.uRimL.value.setRGB(L[0], L[1], L[2]); rim.uRimR.value.setRGB(Wm[0], Wm[1], Wm[2]); rim.uTopL.value.setRGB(tl(L[0], .35), tl(L[1], .35), tl(L[2], .35));
    rim.uRim.value = (1.15 + .35 * cast + boom * 2.2 + .35 * open) * lum;
    back.color.setRGB(L[0], L[1], L[2]); back.intensity = (3.4 + 2.0 * cast + 7 * boom) * lum;
    side.color.setRGB(Wm[0], Wm[1], Wm[2]); side.intensity = (2.4 + 1.0 * cast) * lum;
    face.color.setRGB(lerp(1, L[0], cast * .35), lerp(.90, L[1], cast * .35), lerp(.80, L[2], cast * .35));
    face.intensity = (1.7 + .4 * cast) * lum; sky.intensity = (.7 + .3 * cast) * lum;
    if (hall) {
      /* And here most of it is the candles. They come up with him, a few more for each
         thing it finds; it takes a breath, and they lean and go low; and then it says it. */
      const know = said ? 1 : mind.sure, breath = mind.in * (said ? 1 - ss(since, 0, .30) : 1), gain = (1 - .20 * verdict) * (1 + .5 * boom);
      hall.pose({ amt: inL * (1 - .30 * open), lit: inL * (.52 + .50 * know), draw: breath, day: 1 + .5 * cast, word: said ? verdict * (1 - .3 * open) : 0, gain, t, still: s.still });
      rim.uFill.value = inL * (.62 + .30 * know) * (1 - .62 * breath) * (1 - .25 * open); side.intensity += 1.3 * inL * (1 - .5 * breath); face.intensity += .55 * inL * (1 - .5 * breath);
    }
    /* In the window cut the camera backs out past his shoulder. That close he is
       a dark shape going by, and the light finds him once there is room for it. */
    flat.uDark.value = .78 * inL; here_.value = C ? (opens === 'hat' ? ss(s.v, C.grow[1] + 9, C.room[1] + 6) : ss(cam.position.z, .74, 1.8)) : ss(s.near, -.45, -.20);

    /* --- the room. Focus goes from the wall to the wings as they open: what is
       behind a thing with that many edges has to stop having any. --- */
    const lit = said ? verdict : 0, soft = open * .016 + shut * .12, flash = boom * ss(since, 0, .07);
    room.clock.value = t; room.col.value.setRGB(L[0], L[1], L[2]); room.warm.value.setRGB(Wm[0], Wm[1], Wm[2]);
    const goal = reads ? (said ? 4 : mind.sure * 3) : C ? (said ? 4 : Math.min(3, FOUND.filter(f => pull > f[1]).length)) : house === 'gryffindor' ? 1 : house === 'hufflepuff' ? 2 : house === 'slytherin' ? 3 : q > .5 ? 4 : 0;
    cur.turn = s.still ? goal : follow(cur.turn, goal, 3.2, dt);
    for (const m of room.slabs) { const u = m.material.uniforms; u.uAmt.value = (.92 + .22 * cast) * hush * (1 - .25 * open) * (opens === 'window' ? own : 1); u.uShow.value = opens === 'window' ? own : inL; u.uTurn.value = cur.turn * Math.PI / 2; u.uFlash.value = flash; }
    const wu = room.win.material.uniforms;
    wu.uAmt.value = (opens === 'hat' ? inL * hush : lum) * (1 - .22 * open); wu.uCast.value = opens === 'window' ? own : inL; wu.uFlash.value = flash; wu.uRays.value = said ? ss(since, .10, 1.1) * (.9 - .45 * open) : 0;
    wu.uSoft.value = soft * .8; wu.uFrame.value = room.at.stack ? 1 : 1 - ss(lit, 0, .25); wu.uTurn.value = -cur.turn * Math.PI / 6;
    for (const id in room.words) {
      const w = room.words[id], on = id === house; w.fill = s.still ? +on : follow(w.fill, on ? 1 : 0, on ? 9 : 13, dt);
      const show = w.fill > .01 && inL > .01; for (const m of [w.face, w.floor, w.shaft]) if (m) m.visible = show;
      if (!show) continue;
      const c = HOUSE[id].light; w.u.uInk.value.setRGB(tl(c[0], .12), tl(c[1], .12), tl(c[2], .12));
      w.u.uAmt.value = w.fill * inL * (1 - .52 * open); w.u.uSink.value = (1 - w.fill) * .10 * (id === 'ravenclaw' ? 0 : 1);
      if (id === 'ravenclaw') { w.u.uOn.value = Math.max(.0001, lit); w.u.uSoft.value = soft; w.u.uFlash.value = flash; }
    }
    air.u.uTime.value = t; air.u.uPx.value = dpr * px(s) * .8; air.u.uFade.value = (C ? inL * hush : lum) * .55 * (1 - shut);

    /* --- the wings. They come off his shoulders folded, open, and hold. On the
       way out they lift, once, and close round him. --- */
    wings.g.visible = said && open > .001;
    if (wings.g.visible) {
      const u = wings.u, wide = s.phone ? .60 : Math.min(.92, .92 * VW / VH / 1.72), bre = Math.sin(t * 1.15) * idle, gather = Math.sin(Math.PI * ramp(shut, 0, .55));
      wings.pose({ open, raise: .06 * bre - .10 * (1 - open) + .42 * gather, wrap: ss(shut, .10, .85), long: s.phone ? .75 : 0, dt, still: s.still });
      u.uCurl.value = lerp(.22 + .05 * bre + .5 * (1 - open), 1.36, lerp(shut, ss(shut, 0, .92), .5));
      u.uFlex.value = -.10 * bre * open + .30 * gather; u.uTime.value = t;
      u.uCol.value.setRGB(L[0], L[1], L[2]); u.uWarm.value.setRGB(Wm[0], Wm[1], Wm[2]);
      u.uLight.value = 1.25 + .5 * (1 - open) * open * 4; u.uShine.value = 1 - .8 * ss(shut, .2, .7); u.uFade.value = ss(open, 0, .12); u.uSoft.value = .20 * ss(shut, .35, 1);
      u.uCut.value = lerp(1.6, .12, ss(shut, 0, .3)); wings.front.visible = shut > .01;
      wings.g.position.set(mx * -.03 * idle, 1.03 + .012 * bre + .10 * gather + .82 * ss(shut, .2, 1), -.30 - .10 * shut);
      wings.g.rotation.set(.02, mx * .05 * idle * (1 - shut), 0);
      wings.g.scale.setScalar(wide * lerp(.62, 1, ss(open, 0, .8)) * (1 + Math.max(.75, .66 * VW / VH) * ss(shut, 0, .9)));
      motes.u.uTime.value = t; motes.u.uPx.value = dpr * px(s); motes.u.uFade.value = ss(open, .3, 1);
    }

    /* --- where the words go --- */
    const top = toScreen(mouth);
    out.hat.x = top.x; out.hat.y = top.y; out.hat.r = .36 * s.ppm;
  }

  /* ------------------------------------------------------------------------
     THE PATRONUS
     One bird, at the head of the thread, from the dark to the way out. Where it
     is comes from the scroll; how it holds itself comes from how fast that is
     going. Moving, it lies along the path and beats. Stopped, it hangs upright
     over the figure it has just drawn, facing the words.
     --------------------------------------------------------------------- */
  const X = new V3(), Y = new V3(), Z = new V3(), Pw = new V3(), flyQ = new T.Quaternion(), hangQ = new T.Quaternion();
  function fly(s, t, dt) {
    const idle = s.still ? 0 : 1, to = headOut(s), was = cur.out;
    cur.out = s.still || Math.abs(to - cur.out) > .5 ? to : follow(cur.out, to, 6.5, dt);
    const h = cur.out, gone = ss(h, .93, .995), born = ss(s.w, W.swap, W.swap + .13), on = s.w >= W.swap && gone < 1;
    bird.g.visible = outT.m.visible = on;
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
    if (!on) { cur.flew = false; return; }

    /* --- where, and which way --- */
    const at = outT.on(h, t, true).clone(), speed = Math.abs(cur.out - was) / dt * outT.total;
    const near = clamp01(at.z / (7.35 * M));                                 // 1 against the glass, 0 in the picture
    /* The camera is already moving when it appears, and anything that close to
       the glass would be swept off by that. So it starts out going with it. */
    const held = ss(near, .30, 1), hx = ((VW / 2 - s.ax) / s.ws - s.mid.x) * held, hy = ((VH / 2 - s.ay) / s.ws - s.mid.y) * held;
    const bob = Math.sin(t * 2.2) * 7 * idle, sway = Math.sin(t * 1.1) * 5 * idle;
    at.x += hx; at.y += hy;
    cur.hov = s.still ? 1 : follow(cur.hov, Math.max(1 - ss(speed, 90, 620), ss(near, .45, .95)), speed > 300 ? 7 : 2.6, dt);
    if (!cur.flew) cur.hov = 1;
    outT.u.uEnd.value.set(sway + hx, bob + hy, 0); outT.u.uPin.value.set(h - .03, h);
    outT.u.uHead.value = h; outT.u.uTail.value = -1; outT.u.uFade.value = (1 - gone) * (1 - ss(near, .25, .8));
    const k0 = (1 - gone) * born * (1 - .7 * near);
    Pw.set(at.x + sway, at.y + bob, at.z); spark(5, Pw, 110 + 40 * (1 - cur.hov), .26 * k0, .44 * k0, .90 * k0);
    sheet.localToWorld(Pw);

    _s.copy(outT.on(Math.min(1, h + .006), t, true)).sub(outT.on(Math.max(0, h - .006), t, true).clone());
    Y.set(_s.x, -_s.y, _s.z).applyQuaternion(cam.quaternion).normalize();
    Z.copy(camBack).multiplyScalar(.62).addScaledVector(camUp, .78); Z.addScaledVector(Y, -Z.dot(Y)).normalize(); X.crossVectors(Y, Z);
    flyQ.setFromRotationMatrix(_m.makeBasis(X, Y, Z));
    Z.copy(camBack).addScaledVector(camUp, .10).normalize(); Y.copy(camUp).applyAxisAngle(Z, (-.10 + Math.sin(t * .9) * .05 * idle) * (1 - near)); X.crossVectors(Y, Z).normalize(); Y.crossVectors(Z, X);
    hangQ.setFromRotationMatrix(_m.makeBasis(X, Y, Z));
    flyQ.slerp(hangQ, cur.hov);
    if (s.still || !cur.flew) bird.g.quaternion.copy(flyQ); else bird.g.quaternion.slerp(flyQ, 1 - Math.exp(-6.5 * dt));
    cur.flew = true;

    const span = (s.phone ? 250 : 340) * U / 3.7, u = bird.u;
    cur.beat += dt * lerp(lerp(7.5, 3.2, cur.hov), 2.2, near);
    const f1 = Math.sin(cur.beat) * idle, f2 = Math.sin(cur.beat - 1.15) * idle, air_ = 1 - cur.hov;
    bird.pose({ open: lerp(1, .80 + .20 * born, near), raise: lerp(.55 * f1 - .10, .22 * f1, air_), fan: lerp(1.1, .55, air_), dt, still: s.still });
    u.uCurl.value = lerp(.16 + .22 * f2, .10 + .62 * f1, air_); u.uFlex.value = -.22 * f2; u.uTime.value = t;
    u.uLight.value = 1.5; u.uShine.value = 1; u.uSoft.value = .55 * ss(near, .25, 1); u.uFade.value = (1 - gone) * born * lerp(1.25, .85, near);
    for (const d of [birdMotes, fog]) { d.u.uTime.value = t; d.u.uPx.value = dpr * Math.max(.5, s.ws * .72) * (1 + 1.6 * near); d.u.uFade.value = (1 - gone) * born; }
    bird.g.position.copy(Pw).addScaledVector(Y.set(0, 1, 0).applyQuaternion(bird.g.quaternion), span * .74 * (1 - near)); bird.g.scale.setScalar(span);
    bird.g.updateMatrixWorld(true);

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

  /* ------------------------------------------------------------------------
     WORDS
     The lines are in the markup. This says which one is up, and draws what it
     is written in: the same thread, out of the hat's mouth and once round the
     words, never quite still.
     --------------------------------------------------------------------- */
  const says = sec.querySelector('.lw-says'), btn = sec.querySelector('.lw-hat-btn'), ima = sec.querySelector('.lw-ima');
  const lines = Object.fromEntries([...says.querySelectorAll('[data-say]')].map(e => [e.dataset.say, e]));
  const knotEl = Object.fromEntries([...sec.querySelectorAll('[data-knot]')].map(e => [e.dataset.knot, e]));
  let shown = '', pokes = 0, pokeT = -10;

  /* A word at a time, at about the speed the jaw goes. */
  for (const p of Object.values(lines)) {
    let i = 0;
    const walk = n => {
      if (n.nodeType === 1) return [...n.childNodes].forEach(walk);
      const f = document.createDocumentFragment();
      n.data.split(/(\s+)/).forEach(w => { if (!w.trim()) return f.append(w); const e = document.createElement('i'); e.textContent = w; e.style.setProperty('--i', i++); f.append(e); });
      n.replaceWith(f);
    };
    [...p.childNodes].forEach(walk);
  }
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), part = (n, c) => { const e = document.createElementNS(svg.namespaceURI, n); e.setAttribute('class', c); svg.append(e); return e; };
  const pane = part('path', 'lw-say-pane'), haze = part('path', 'lw-say-haze'), string = part('path', 'lw-say-string'), tip = part('circle', 'lw-say-tip');
  tip.setAttribute('r', 2.6); says.prepend(svg);

  /* In the cuts it says it without the box: the words large on the dark beside
     him, and the thread out of the hat runs along under them. */
  if (C) says.setAttribute('data-plain', '');
  /* It has already said why, so what is under the name can say what comes next. */
  const why = reads && sec.querySelector('.lw-why[data-then]'); if (why) why.replaceChildren(...why.dataset.then.split('|').flatMap((l, i) => i ? [document.createElement('br'), l] : [l]));

  const say = { id: null, k: 0, w: 0, h: 0, on: false };
  const N = 96, XS = new Float32Array(N + 1), YS = new Float32Array(N + 1), LS = new Float32Array(N + 1), TAIL = 22;
  const power = v => Math.sign(v) * Math.sqrt(Math.abs(v));
  /* A box that has wrapped is as wide as it is allowed to be, not as wide as what
     is in it, and a string drawn round it would be round nothing on one side. */
  function measure(p) {
    p.style.width = ''; let r = 0; const at = p.getBoundingClientRect(), st = getComputedStyle(p);
    for (const w of p.querySelectorAll('i')) r = Math.max(r, w.offsetLeft + w.offsetWidth);
    p.style.width = Math.min(at.width, Math.ceil(r + parseFloat(st.paddingRight) + 2)) + 'px';
    say.w = p.offsetWidth; say.h = p.offsetHeight;
  }
  function speak(s, want, t, dt) {
    if (want !== say.id) {
      if (say.id && say.on) { lines[say.id].removeAttribute('data-on'); say.on = false; }
      say.k = s.still || !say.id ? 0 : Math.max(0, say.k - dt / .20);
      if (!say.k) { say.id = want; if (want) measure(lines[want]); }
    } else if (want) say.k = s.still ? 1 : Math.min(1, say.k + dt / .66);
    svg.style.opacity = say.id && say.k ? 1 : 0;
    if (!say.id || !say.k) return;
    const p = lines[say.id];
    if (want === say.id && !say.on && say.k > .30) { say.on = true; p.setAttribute('data-on', ''); }

    /* Beside the hat where there is room for that; on a phone there is only room
       under his feet, and the string goes down past him to it. */
    const a = say.w / 2, b = say.h / 2, r = out.hat.r, mxX = out.hat.x, myY = out.hat.y;
    const cx = s.phone ? VW / 2 : Math.min(mxX + r * 1.70 + a, VW - 16 - a), cy = s.phone ? Math.min(out.foot + .24 * s.ppm + b, VH - b - 82) : Math.min(myY + r * .18, VH - b - 20);
    if (C) return line(s, p, mxX, myY, r);
    /* Joins the outline going its way, from the left, or from above on a phone. */
    const th0 = s.phone ? -.62 : Math.PI + .10, turns = Math.PI * 2 + .34, wob = v => (Math.sin(v * 3 + t * 1.3) * 1.9 + Math.sin(v * 5 - t * .9) * 1.2);
    const rim_ = (th, out_) => { const c = Math.cos(th), n = Math.sin(th), g = wob(th) + out_; return [cx + power(c) * a + c * g, cy + power(n) * b + n * g]; };
    const [ex, ey] = rim_(th0, 0), [ex2, ey2] = rim_(th0 + .02, 0), el = Math.hypot(ex2 - ex, ey2 - ey) || 1, reachK = Math.hypot(ex - mxX, ey - myY) * .46;
    const c1x = mxX + (s.phone ? r * .95 : r * .34), c1y = myY + (s.phone ? r * .10 : r * .30), c2x = ex - (ex2 - ex) / el * reachK, c2y = ey - (ey2 - ey) / el * reachK;
    for (let i = 0; i <= N; i++) {
      if (i <= TAIL) {
        const u = i / TAIL, v = 1 - u, A = v * v * v, B_ = 3 * v * v * u, C = 3 * v * u * u, D = u * u * u;
        XS[i] = A * mxX + B_ * c1x + C * c2x + D * ex; YS[i] = A * myY + B_ * c1y + C * c2y + D * ey;
      } else { const u = (i - TAIL) / (N - TAIL), q = rim_(th0 + u * turns, Math.max(0, u - .93) * 90); XS[i] = q[0]; YS[i] = q[1]; }
      LS[i] = i ? LS[i - 1] + Math.hypot(XS[i] - XS[i - 1], YS[i] - YS[i - 1]) : 0;
    }
    const e = say.k * say.k * (3 - 2 * say.k), len = LS[N] * e; let d = `M${XS[0].toFixed(1)} ${YS[0].toFixed(1)}`, hx = XS[0], hy = YS[0];
    for (let i = 1; i <= N && LS[i - 1] < len; i++) {
      const f = Math.min(1, (len - LS[i - 1]) / (LS[i] - LS[i - 1] || 1)); hx = lerp(XS[i - 1], XS[i], f); hy = lerp(YS[i - 1], YS[i], f); d += `L${hx.toFixed(1)} ${hy.toFixed(1)}`;
    }
    string.setAttribute('d', d); haze.setAttribute('d', d); tip.setAttribute('cx', hx.toFixed(1)); tip.setAttribute('cy', hy.toFixed(1));
    let g = ''; for (let i = TAIL; i <= N - 5; i++) g += (g ? 'L' : 'M') + XS[i].toFixed(1) + ' ' + YS[i].toFixed(1);
    pane.setAttribute('d', g + 'Z'); pane.style.opacity = ss(say.k, .22, .75).toFixed(2);
    p.style.transform = `translate3d(${(cx - a).toFixed(1)}px,${(cy - b).toFixed(1)}px,0)`;
  }

  const archR = new V3();
  function line(s, p, hx, hy, r) {
    const low = s.phone || (reads && room.at.stack);
    const x = low ? (VW - say.w) / 2 : Math.min(Math.max(hx + r * 1.62, toScreen(archR.set(room.arch.value.x, 0, WALL_Z), rest).x + r * .30), VW - 24 - say.w), y = low ? Math.min(out.foot + .30 * s.ppm, VH - say.h - 72) : Math.max(24, hy - say.h * .62), base = y + say.h + 7;
    const x0 = x - 2, x1 = x + say.w + 4, e = say.k * say.k * (3 - 2 * say.k);
    /* Out of the mouth and down to the line, and off the end of it a little. */
    const ax = low ? Math.min(x0 - 6, hx - r * 1.9) : hx + r * .30, d = low ? `M${(hx - r * .3).toFixed(1)} ${(hy + r * .2).toFixed(1)}C${ax.toFixed(1)} ${(hy + r * .6).toFixed(1)} ${(x0 - 34).toFixed(1)} ${base.toFixed(1)} ${x0.toFixed(1)} ${base.toFixed(1)}`
      : `M${ax.toFixed(1)} ${(hy + r * .30).toFixed(1)}C${lerp(ax, x0, .30).toFixed(1)} ${(base + r * .34).toFixed(1)} ${lerp(ax, x0, .55).toFixed(1)} ${(base + 1).toFixed(1)} ${x0.toFixed(1)} ${base.toFixed(1)}`;
    /* What it finds it says one word at a time, and the line under them gets there with it. */
    const xe = say.id === 'look' ? lerp(x0 + say.w * .16, x1, Math.min(1, mind.sure * 1.12)) : x1, full = d + `L${xe.toFixed(1)} ${base.toFixed(1)}`;
    string.setAttribute('d', full); haze.setAttribute('d', full);
    /* Measuring a path is slow, and once it is all there it does not need it. */
    const whole = e >= 1, len = whole ? 0 : string.getTotalLength(), at = whole ? { x: xe, y: base } : string.getPointAtLength(len * e), dash = whole ? 'none' : `${(len * e).toFixed(1)} ${(len + 9).toFixed(1)}`;
    if (line.dash !== dash) line.dash = string.style.strokeDasharray = haze.style.strokeDasharray = dash;
    tip.setAttribute('cx', at.x.toFixed(1)); tip.setAttribute('cy', at.y.toFixed(1));
    p.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
  }

  function words(s, house, here, t, dt, said) {
    const q = s.q;
    if (house !== shown) { shown = house; sec.dataset.lwHouse = house; }

    let want = null;
    if (here && s.near > -.3 && s.w < .02) {
      if (C) want = said || s.v < C.ask || (reads ? s.v > C.gather[0] + 2 : q > Q.eat[0] + .004) ? null : reads ? 'look' : 'ask';
      else if (house !== 'none' && !said) want = house;
      else if (said) want = null;                                     // it is written behind him
      else if (q > .10 && q < Q.gryffindor[0]) want = 'hello';
      else if (q >= Q.weigh[0]) want = q < Q.eat[0] + .012 ? 'weigh' : ramp(q, Q.eat[0], Q.eat[1]) < BITE[2] + .06 ? 'eat' : 'settles';
      if (t - pokeT < 1.9) want = 'poke' + (1 + pokes % 3);
    }
    speak(s, want, t, dt);
    /* It hears itself, and crosses it out. */
    if (!C) for (const id of ['gryffindor', 'hufflepuff', 'slytherin']) { const no = q > Q[id][1] - .034; if (lines[id]._no !== no) { lines[id]._no = no; lines[id].toggleAttribute('data-no', no); } }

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

  /* Everything is drawn once, off the page, before any of it is needed: the
     frames it would otherwise be compiled on are the ones that matter. */
  const all = [...(hall ? hall.all : []), ...minds.map(o => o.m), ...(clock ? [clock.g, ...clock.all] : []), wings.g, wings.front, bird.g, veil, inn.m, outT.m, ...Object.values(room.words).flatMap(w => [w.face, w.floor, w.shaft].filter(Boolean))];
  all.forEach(o => { o.visible = true; });
  aim(cam, VW / 2, VH * .8, VH * .3);
  /* This asks the driver over and over whether it is done. One that never says so
     must not be the reason nobody sees any of it. */
  await Promise.race([Promise.all([renderer.compileAsync(scene, cam), clock && clock.ready(renderer)]), new Promise(k => setTimeout(k, 6000))]);
  await breath(); if (clock) { clock.heights(renderer); await breath(); }
  /* One at a time: the first time anything is drawn is when it is handed over. Into
     four pixels of it, since nobody is looking. */
  renderer.setScissorTest(true); renderer.setScissor(0, 0, 2, 2);
  const each = []; scene.traverse(o => { if (o.isMesh || o.isPoints) { each.push([o, o.layers.mask]); o.layers.mask = 0; } });
  for (const [o, mask] of each) { o.layers.mask = mask; renderer.render(scene, cam); o.layers.mask = 0; await breath(); }
  for (const [o, mask] of each) o.layers.mask = mask;
  renderer.setScissorTest(false); renderer.clear();
  all.forEach(o => { o.visible = false; }); if (hall) hall.all.forEach(o => { o.visible = true; });
  stage.querySelector('.lw-world').after(canvas);

  return { frame, size() { size(); if (say.id) { say.w = lines[say.id].offsetWidth; say.h = lines[say.id].offsetHeight; } } };
}
