/* The mascot as a real 3D figure, standing on the hero's ledge. A PREVIEW:
   index.html only asks for this file when the address has ?mascot=3d in it, so
   nobody else downloads a byte of it.

   public/models/mascot.glb holds one body and a wardrobe. Every garment is its
   own mesh, made to fit that body, so an outfit is only a question of which
   meshes are showing: nothing is redrawn to change a shirt. All of it hangs on
   one skeleton, so every outfit takes every pose, and a new movement is a new
   clip in that file and one more line under Pose.

   Both pairs of shoes are built on other people's models (CC BY 4.0), so this
   file also adds their names to the credits in the last line of Contact. */
import * as T from '../vendor/three-sorting.js';
import { MeshoptDecoder } from '../vendor/meshopt-decoder.js';

const host = document.getElementById('sx-mascot');
const bot = host && host.querySelector('.sx-mascot-bot');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* --- what he owns ----------------------------------------------------------
   show: the meshes (his own arms and thighs are only on with a short sleeve or a
   short leg: what is not shown cannot come through the cloth). paint: cloth name -> colour, for the same cut in another
   colour. */
const WARDROBE = {
  Pose: [{ name: 'Stand', clip: 'Stand', at: -.065 }, { name: 'Sit', clip: 'Sit', edge: -.02 }, { name: 'Wave', clip: 'Wave', look: .45, at: -.006 }, { name: 'Dab', clip: 'Dab', look: .15, at: -.065 }],   // look: how far his head may follow the pointer. edge: where the ledge's face is, forward of his middle. at: how far he moves over, so that both shoes are on the ledge
  Top: [
    { name: 'Hoodie', show: ['hoodie'], straps: 'straps-hoodie' },
    { name: 'Jacket', show: ['tee', 'jacket'], straps: 'straps-jacket' },
    { name: 'White T-shirt', show: ['tee', 'arms'], straps: 'straps-tee' },
    { name: 'Black T-shirt', show: ['tee', 'arms'], straps: 'straps-tee', paint: { tee: { 'Tee cloth': 0x23252c, 'Tee rib': 0x15161a } } }
  ],
  Pants: [
    { name: 'Joggers', show: ['joggers'] },
    { name: 'Cargos', show: ['cargos'] },
    { name: 'Shorts', show: ['shorts', 'thighs'] }
  ],
  Shoes: [
    { name: 'Hi-tops', show: ['shoes'] },
    { name: 'Hi-tops green', show: ['shoes'], paint: { shoes: { 'Shoe orange': 0x0f6b43 } } },
    { name: 'Sneakers', show: ['sneakers'] },
    { name: 'Sneakers green', show: ['sneakers'], paint: { sneakers: { 'Shoe orange': 0x0f6b43 } } }
  ],
  Headphones: [
    { name: 'Black', show: ['phones'] },
    { name: 'Cream', show: ['phones'], paint: { phones: { 'Dark plastic': 0xf1e9dc, Ring: 0x0f6b43 } } },
    { name: 'None', show: [] }
  ],
  Bag: [
    { name: 'On', show: ['bag'], bag: true },
    { name: 'Off', show: [] }
  ],
  Face: [{ name: 'Happy', face: 'happy' }, { name: 'Wink', face: 'wink' }, { name: 'Wow', face: 'wow' }, { name: 'Love', face: 'love' }]
};
/* The face is a 44 x 32 screen. Blocks: x, y, width, height. */
const EYE = [[6, 18, 2, 2], [7, 16, 2, 2], [9, 14, 5, 2], [14, 16, 2, 2], [15, 18, 2, 2]];
const over = (b, dx) => b.map(([x, y, w, h]) => [x + dx, y, w, h]);
const SMILE = [[17, 22, 2, 2], [19, 24, 6, 2], [25, 22, 2, 2]];
const HEART = [[7, 12, 3, 2], [12, 12, 3, 2], [6, 14, 10, 3], [7, 17, 8, 2], [9, 19, 4, 2], [10, 21, 2, 1]];
const FACES = {
  happy: [...EYE, ...over(EYE, 21), ...SMILE],
  wink: [...EYE, [28, 16, 9, 2], ...SMILE],
  wow: [[8, 12, 5, 7], [31, 12, 5, 7], [19, 21, 6, 2], [18, 22, 2, 4], [24, 22, 2, 4], [19, 25, 6, 2]],
  love: [...HEART, ...over(HEART, 22), ...SMILE]
};
const ALWAYS = ['head', 'body', 'socks'];
const worn = { Pose: 0, Top: 0, Pants: 0, Shoes: 0, Headphones: 0, Bag: 0, Face: 0 };

const CREDIT = '. Mascot\u2019s shoes, changed from: <a href="https://sketchfab.com/3d-models/sneakers-689c29ec3a8a4f44b32f616bcb97cfaa" target="_blank" rel="noopener noreferrer">sneakers</a> by abazibiz and <a href="https://sketchfab.com/3d-models/sneaker-727370d6df3e47bfabc30ac1b10fb445" target="_blank" rel="noopener noreferrer">Sneaker</a> by fec00752, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>';

/* --- the room ------------------------------------------------------------- */
/* FRAME is the part of the world he stands in: 1 wide, 1.32 high, its lower edge
   the top of the ledge. ROOM is what is drawn round it, in the same measure: arms
   at the sides, and below the ledge for his legs, and their shadow, when he sits. */
const FRAME = 1.32, ROOM = { side: .2, top: .02, below: .5 }, WIDE = 1 + 2 * ROOM.side, HIGH = FRAME + ROOM.top + ROOM.below;
const canvas = document.createElement('canvas');
canvas.className = 'sx-mascot-3d';
canvas.setAttribute('role', 'img');
canvas.setAttribute('aria-label', 'The mascot in 3D. Drag to turn him round.');
const grip = document.createElement('div'); grip.className = 'sx-mascot-grip';      // what you drag: him, not the empty room round him
const css = document.createElement('style');
css.textContent = `
  .sx-mascot { --him: 98%; --him-x: -6%; }
  .sx-mascot-grip { position: absolute; left: var(--him-x); bottom: 69.81%;          /* the ledge's top line: 30.10% + its own first half pixel */ width: var(--him); aspect-ratio: 1 / ${FRAME}; cursor: grab; touch-action: pan-y; }
  .sx-mascot-grip:active { cursor: grabbing; }
  .sx-mascot-3d { position: absolute; left: calc(var(--him-x) - var(--him) * ${ROOM.side}); bottom: 69.81%; width: calc(var(--him) * ${WIDE}); aspect-ratio: ${WIDE} / ${HIGH}; translate: 0 ${ROOM.below / HIGH * 100}%; pointer-events: none; opacity: 0; transition: opacity .5s; }
  .sx-mascot[data-3d] .sx-mascot-3d { opacity: 1; }
  .sx-mascot[data-3d] .sx-mascot-bot, .sx-mascot[data-3d] .sx-mascot-ping { visibility: hidden; }
  .sx-wear { position: fixed; z-index: 60; left: 50%; bottom: max(14px, env(safe-area-inset-bottom)); translate: -50% 0; display: flex; gap: 4px; max-width: calc(100vw - 16px); box-sizing: border-box; padding: 5px; overflow-x: auto; scrollbar-width: none;
    border-radius: 16px; background: rgba(18,18,17,.9); border: 1px solid rgba(244,241,236,.14); font-family: var(--sx-ui, sans-serif); transition: opacity .3s, visibility .3s; }
  .sx-wear[hidden] { display: flex; opacity: 0; visibility: hidden; }
  .sx-wear button { flex: none; min-width: 74px; min-height: 44px; padding: 5px 11px; border: 0; border-radius: 11px; background: none; color: #f4f1ec; font: inherit; font-size: 12.5px; line-height: 1.25; text-align: left; cursor: pointer; }
  .sx-wear button:hover { background: rgba(244,241,236,.09); }
  .sx-wear button:focus-visible { outline: 2px solid #e0542a; outline-offset: -2px; }
  @media (max-width: 760px) {                 /* room for his head under the menu, and for the bar over the Resume button */
    .sx-mascot[data-3d] { top: 21%; --him: 84%; --him-x: 0%; }
    .sx-wear { bottom: calc(76px + env(safe-area-inset-bottom)); }
  }
  .sx-wear small { display: block; font-size: 10.5px; color: rgba(244,241,236,.62); }`;

/* --- the studio -------------------------------------------------------------
   A dark room with lit panels in it, painted straight into a small picture of
   everything round him: that is what the helmet, the glass and the soles
   reflect. The lamps add what a picture cannot: a key with a real shadow. */
const half = v => { if (v <= 0) return 0; const e = Math.max(-14, Math.min(15, Math.floor(Math.log2(v)))); return v < 6.1e-5 ? Math.round(v * 16777216) : ((e + 15) << 10) + Math.min(1023, Math.round((v / 2 ** e - 1) * 1024)); };
const PANELS = [                                // where (x right, y up, z to you), how wide, how soft, colour x strength
  { at: [.75, .85, .75], wide: [.62, .36], soft: .10, c: [1, .90, .76], k: 7.5 },       // the key: large, warm, upper right, from the middle of the page
  { at: [-.95, .30, .55], wide: [.20, .75], soft: .10, c: [1, .90, .80], k: 1.3 },      // a tall one on his other side. Not blue: blue light on orange is pink
  { at: [-.80, .55, -.75], wide: [.35, .60], soft: .14, c: [1, .93, .86], k: 2.2 },    // behind him: draws his edge off the dark page
  { at: [.90, .35, -.70], wide: [.28, .60], soft: .14, c: [1, .74, .50], k: 2.2 },      // behind him, warm
  { at: [0, 1, .05], wide: [.8, .5], soft: .25, c: [1, .95, .9], k: 1.2 }
];
function surround() {
  const W = 256, H = 128, d = new Uint16Array(W * H * 4), P = PANELS.map(p => { const n = Math.hypot(...p.at), z = p.at.map(v => v / n), x = [z[2], 0, -z[0]], m = Math.hypot(...x) || 1; if (m < 1e-3 || (!x[0] && !x[2])) x[0] = 1; for (let i = 0; i < 3; i++) x[i] /= m; return { ...p, z, x, y: [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]] }; });
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], edge = (v, w, s) => { const t = Math.max(0, Math.min(1, (w - Math.abs(v)) / s + .5)); return t * t * (3 - 2 * t); };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const lat = (.5 - (j + .5) / H) * Math.PI, lon = ((i + .5) / W - .5) * 2 * Math.PI, v = [Math.cos(lat) * Math.cos(lon), -Math.sin(lat), Math.cos(lat) * Math.sin(lon)], up = v[1] * .5 + .5;
    const c = [.09 + .17 * up, .085 + .16 * up, .10 + .17 * up];
    for (const p of P) { const f = dot(v, p.z); if (f <= .05) continue; const a = edge(dot(v, p.x) / f, p.wide[0], p.soft) * edge(dot(v, p.y) / f, p.wide[1], p.soft) * p.k; for (let n = 0; n < 3; n++) c[n] += a * p.c[n]; }
    /* the ledge under him throws some green up */
    const g = Math.max(0, -v[1]); c[0] += .05 * g; c[1] += .16 * g; c[2] += .04 * g;
    d.set([half(c[0]), half(c[1]), half(c[2]), 15360], (j * W + i) * 4);
  }
  const t = new T.DataTexture(d, W, H, T.RGBAFormat, T.HalfFloatType); t.mapping = 303; t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t;
}
function studio(scene, lamps) {
  scene.environment = surround(); scene.environmentIntensity = .74;
  const lamp = (c, i, x, y, z) => { const l = new T.DirectionalLight(c, i); l.position.set(x, y, z); scene.add(l); return l; };
  const key = lamps.key = lamp(0xfff0dc, 2.35, 1.7, 2.7, 2.5); key.target.position.set(0, .5, 0); scene.add(key.target);
  key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 5; key.shadow.bias = -.0008; key.shadow.normalBias = .016;
  Object.assign(key.shadow.camera, { left: -.95, right: .95, top: 1.0, bottom: -1.0, near: 1, far: 7 }); key.shadow.camera.updateProjectionMatrix();
  lamp(0xffe6d2, .8, -2.2, 1.4, -1.6); lamp(0xffd9bc, .8, 2.0, 1.2, -1.8);
}
/* How dark a fold is was worked out in Blender and sits in the vertex colours.
   It holds back the light from all round, and some of the key; and a fold in
   orange cloth goes deep orange, not grey, because the light in there has
   already bounced off orange. (Jimenez and others, 2016.) */
const folds = m => {
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '').replace('#include <aomap_fragment>', `
      float ao = .10 + .90 * vColor.r; vec3 al = diffuseColor.rgb;
      vec3 deep = max(vec3(ao), ((ao * (2.0404 * al - .3324) + (-4.7951 * al + .6417)) * ao + (2.7552 * al + .6903)) * ao);
      reflectedLight.indirectDiffuse *= deep; reflectedLight.directDiffuse *= mix(vec3(1.), deep, .5);
      // his sheen leans to his own colour: plain white on orange reads as pink, on navy as grey
      reflectedLight.indirectSpecular *= ao * mix(vec3(1.), al / max(max(al.r, al.g), max(al.b, .01)), .65); reflectedLight.directSpecular *= mix(1., ao, .6);
      #ifdef USE_CLEARCOAT
        clearcoatSpecularIndirect *= ao; clearcoatSpecularDirect *= mix(1., ao, .6);
      #endif`).replace('#include <tonemapping_fragment>', FILM);
  };
};
/* Bright light runs into white slowly, each colour by itself, the way film does:
   lit orange turns to warm yellow-orange, where a flat cut would leave a patch. */
const FILM = 'gl_FragColor.rgb = min(gl_FragColor.rgb, .55) + .45 * (1. - exp(-max(gl_FragColor.rgb - .55, 0.) / .45));';

const lamps = {};
function start() {
  const gl = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  gl.outputColorSpace = T.SRGBColorSpace; gl.toneMapping = T.NoToneMapping; gl.setClearColor(0, 0);
  gl.shadowMap.enabled = true; gl.shadowMap.type = 1;
  const scene = new T.Scene(), man = new T.Group(); scene.add(man);

  /* The camera stands as low as the ledge does. The ledge is a flat drawing with
     no top to see, only its edge; from any higher up, the foot in front lands
     below that edge and the foot behind hangs above it. From here every point he
     can stand on is on the one line. The view is shifted up, not tilted. */
  const D = 7.6, cam = new T.PerspectiveCamera(2 * Math.atan(FRAME / D) * 180 / Math.PI, 1 / (2 * FRAME), 2, 14);
  cam.position.set(0, 0, D); cam.setViewOffset(1, 2 * FRAME, -ROOM.side, -ROOM.top, WIDE, HIGH);

  studio(scene, lamps);
  const part = {}, pixels = new Uint8Array(352 * 256 * 4), screen = new T.DataTexture(pixels, 352, 256, T.RGBAFormat);
  screen.colorSpace = T.SRGBColorSpace; screen.minFilter = screen.magFilter = T.LinearFilter;
  let base = [];
  /* The face, eight dots to a block: navy glass, the blocks with a hair of dark
     between them, and the light they spill on the glass round them. */
  const draw = (list, shut) => {
    const on = new Float32Array(44 * 32);
    for (const [x, y, w, h] of list) for (let v = y; v < y + h; v++) for (let u = x; u < x + w; u++) if (!shut || y > 20 || v === y + (h >> 1)) on[v * 44 + u] = 1;
    let spill = on; for (let n = 0; n < 3; n++) { const a = new Float32Array(44 * 32); for (let v = 0; v < 32; v++) for (let u = 0; u < 44; u++) { let t = 0; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) t += spill[Math.max(0, Math.min(31, v + y)) * 44 + Math.max(0, Math.min(43, u + x))]; a[v * 44 + u] = t / 9; } spill = a; }
    const at = (v, u) => spill[Math.max(0, Math.min(31, v)) * 44 + Math.max(0, Math.min(43, u))];
    for (let y = 0; y < 256; y++) for (let x = 0; x < 352; x++) {
      const i = (y * 352 + x) * 4, lit = on[(y >> 3) * 44 + (x >> 3)], seam = (x & 7) === 0 || (y & 7) === 0 ? .9 : 1, v = y / 8 - .5, u = x / 8 - .5, a = Math.floor(v), b = Math.floor(u), q = v - a, p = u - b;
      const g = (at(a, b) * (1 - p) + at(a, b + 1) * p) * (1 - q) + (at(a + 1, b) * (1 - p) + at(a + 1, b + 1) * p) * q, k = y / 256;
      if (lit) { pixels[i] = 122 * seam; pixels[i + 1] = 255 * seam; pixels[i + 2] = 52 * seam; } else { pixels[i] = 11 - 7 * k + 20 * g; pixels[i + 1] = 15 - 9 * k + 120 * g; pixels[i + 2] = 34 - 20 * k + 14 * g; }
      pixels[i + 3] = 255;
    }
    screen.needsUpdate = true; dirty = true;
  };
  const wear = () => {
    for (const n in part) if (!ALWAYS.includes(n)) part[n].visible = false;
    for (const [slot, i] of Object.entries(worn)) {
      const it = WARDROBE[slot][i];
      for (const n of it.show || []) {
        part[n].visible = true;
        part[n].traverse(o => { if (o.isMesh) { const c = it.paint && it.paint[n] && it.paint[n][o.material.userData.cloth]; o.material.color.copy(o.material.userData.own); if (c !== undefined) o.material.color.set(c); } });
      }
      if (it.bag) part[WARDROBE.Top[worn.Top].straps].visible = true;
      if (it.face) draw(base = FACES[it.face]);
      if (it.clip) pose(it);
    }
    dirty = true;
  };

  /* --- how he holds himself ------------------------------------------------
     Each pose is a short loop. A new one fades in over the old. With reduced
     motion he changes at once and then holds still, half way through it. */
  let mixer, skull, current = null, look = 1, edge = .3, aside = 0;
  const clips = {}, pose = it => {
    const a = clips[it.clip]; look = it.look ?? 1; edge = it.edge ?? .3; aside = it.at ?? 0; if (calm || !current) { wall.position.z = edge; man.position.x = aside; } if (!a || a === current) return;
    a.reset().play(); if (calm) { if (current) current.stop(); a.time = a.getClip().duration / 2; } else if (current) { current.fadeOut(.45); a.fadeIn(.45); }
    current = a; dirty = true;
  };
  let feet = []; const at = new T.Vector3(), bare = new T.Quaternion(), q = new T.Quaternion(), up = new T.Quaternion(), turn = new T.Euler(0, 0, 0, 'YXZ');

  /* --- turning him, and where he looks ------------------------------------ */
  const REST = .30; let yaw = REST, spin = 0, held = null, lookX = 0, lookY = 0, hx = 0, hy = 0, dirty = true, seen = true, blink = 3, last = 0;
  grip.addEventListener('pointerdown', e => { held = e.clientX; grip.setPointerCapture(e.pointerId); });
  grip.addEventListener('pointermove', e => { if (held !== null) { spin = (e.clientX - held) * .014; yaw += spin; held = e.clientX; dirty = true; } });
  for (const t of ['pointerup', 'pointercancel']) grip.addEventListener(t, () => { held = null; });
  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    const r = grip.getBoundingClientRect(); lookX = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / (innerWidth * .45))); lookY = Math.max(-1, Math.min(1, (e.clientY - r.top - r.height * .3) / (innerHeight * .6)));
  }, { passive: true });
  /* The ledge is a picture under the canvas; these two sheets lie exactly on its
     two faces, see-through but for the shadow he throws on them, and a thin dark
     line under each sole: where it starts, where it ends, how firmly it stands. */
  const soles = [new T.Vector3(), new T.Vector3()], catcher = new T.MeshStandardMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide });
  catcher.onBeforeCompile = s => {
    s.uniforms.soles = { value: soles };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform vec3 soles[2];').replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>').replace('#include <opaque_fragment>', `
      float dark = .36 * (1. - getShadowMask());
      for (int i = 0; i < 2; i++) dark = max(dark, .62 * soles[i].z * smoothstep(-.012, .022, vAt.x - soles[i].x) * smoothstep(-.012, .022, soles[i].y - vAt.x) * exp(vAt.y / .016));
      gl_FragColor = vec4(0., .07, .04, dark);`).replace('#include <tonemapping_fragment>', '');
  };
  const wall = new T.Mesh(new T.BufferGeometry(), catcher); wall.receiveShadow = true; wall.frustumCulled = false; wall.renderOrder = -1; scene.add(wall);
  const fit = () => {
    const a = host.querySelector('.sx-mascot-ledge'), u = grip.offsetWidth, x = v => (a.offsetLeft + v / 218.6 * a.offsetWidth - grip.offsetLeft) / u - .5, y = v => -v / 370 * a.offsetHeight / u;
    const v = [[0, .5, 0], [168, .5, 0], [1, 237.5, 0], [168, .5, 0], [218.6, 70.5, -.12], [0, 369, 0], [168, .5, 0], [0, 369, 0], [1, 237.5, 0]].flatMap(([p, q, z]) => [x(p), y(q - .5), z]);
    wall.geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(v), 3)); wall.geometry.setAttribute('normal', new T.BufferAttribute(new Float32Array(v.length).map((_, i) => i % 3 === 2 ? 1 : 0), 3));
  };
  /* He is small, so he gets two dots to a pixel even on a plain screen. A device
     that cannot keep up draws him coarser, step by step, until it can. (Phones
     saving battery show 30 pictures a second on purpose; that is not slow.) */
  let ease = 1, slow = 0;
  const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w) return; fit(); gl.setPixelRatio(Math.max(2, Math.min(3, devicePixelRatio || 1)) * ease); gl.setSize(w, h, false); dirty = true; };
  new ResizeObserver(size).observe(canvas);

  const bar = document.createElement('div'); bar.className = 'sx-wear'; bar.hidden = true; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Change his outfit');
  for (const slot in WARDROBE) {
    const b = document.createElement('button'); b.type = 'button'; const say = () => { b.innerHTML = `<small>${slot}</small>${WARDROBE[slot][worn[slot]].name}`; }; say();
    b.onclick = () => { worn[slot] = (worn[slot] + 1) % WARDROBE[slot].length; wear(); say(); }; bar.append(b);
  }
  document.body.append(bar);
  new IntersectionObserver(e => { seen = e[0].isIntersecting; }, { threshold: .05 }).observe(grip);

  const tick = now => {
    requestAnimationFrame(tick);
    const there = seen && !document.hidden && +getComputedStyle(host).opacity > .05; bar.hidden = !there;
    if (!there || now - last < 15) return;
    const gap = now - last, dt = Math.min(.05, gap / 1000), t = now / 1000; last = now;
    if (!calm && gap < 400 && ease > .5) { slow = Math.max(0, slow + (gap > 42 ? 1 : -1)); if (slow > 45) { slow = 0; ease *= .75; size(); } }
    if (held === null && Math.abs(spin) > .0005) { yaw += spin; spin *= .93; dirty = true; }
    const face = Math.cos(yaw), tx = face > 0 ? (lookX * .62 * face - (yaw - Math.round(yaw / 6.2832) * 6.2832) * .25) * look : 0, ty = face > 0 ? lookY * .22 * look : 0, k = calm ? 1 : 1 - Math.exp(-dt * 6);
    hx += (tx - hx) * k; hy += (ty - hy) * k;
    blink -= dt; if (!calm && blink < 0) { const shut = blink > -.13; if (shut !== tick.shut) draw(base, tick.shut = shut); if (!shut) blink = 2.5 + Math.random() * 3; }
    if (calm && !dirty && Math.abs(tx - hx) < .001) return;
    /* The mixer leaves a bone alone while its value stays the same, so last frame's head turn has to come off first, or the turns pile up. */
    wall.position.z += (edge - wall.position.z) * k; man.position.x += (aside - man.position.x) * k;
    skull.quaternion.copy(bare); mixer.update(calm ? 0 : dt); bare.copy(skull.quaternion); man.rotation.y = 0; man.updateMatrixWorld(true);
    /* his own head turn comes on top of the pose: turned in the room, not in the bone's own axes */
    skull.parent.getWorldQuaternion(up); q.setFromEuler(turn.set(hy, hx, calm ? 0 : Math.sin(t * .8) * .018)); skull.quaternion.premultiply(q.multiply(up)).premultiply(up.invert());
    man.rotation.y = yaw; man.updateMatrixWorld(true);
    feet.forEach(([heel, toe], i) => { heel.getWorldPosition(at); const x = at.x, up = at.y - heel.userData.stands; toe.getWorldPosition(at); soles[i].set(Math.min(x, at.x) - .055, Math.max(x, at.x) + .055, Math.max(0, 1 - Math.abs(up) * 25)); });
    gl.render(scene, cam); dirty = false;
  };

  new T.GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load('public/models/mascot.glb', g => {
    const all = new Set(Object.values(WARDROBE).flat().flatMap(it => [...(it.show || []), it.straps]).concat(ALWAYS));
    g.scene.traverse(o => { if (all.has(o.name) && !part[o.name]) part[o.name] = o; });
    for (const n in part) part[n].traverse(m => {
      if (!m.isMesh) return;
      m.material = m.material.clone(); m.material.userData = { cloth: m.material.name, own: m.material.color.clone() }; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; folds(m.material);
      m.material.sheen = 0;                     // cloth fuzz: fine in Blender, here it only greys the dark pieces
      if (/^Screen/.test(m.material.name)) m.material = new T.MeshStandardMaterial({ name: 'Screen', color: 0x04060f, roughness: .09, emissive: 0xffffff, emissiveMap: screen, userData: m.material.userData }), m.material.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <aomap_fragment>', 'reflectedLight.directSpecular *= 0.; reflectedLight.indirectSpecular *= vec3(.34, .46, .88);'); };      // lamps are points, and glass would show them as dots: it mirrors the panels only, and cools them, being navy itself

    });
    man.add(g.scene); man.updateMatrixWorld(true);
    /* One shoe of each pair is in the file. The other is its reflection, tied to
       the same bones on the other side of him. */
    for (const n of ['shoes', 'sneakers']) {
      const left = []; part[n].traverse(m => { if (m.isSkinnedMesh) left.push(m); });
      for (const m of left) {
        const b = m.skeleton.bones, flip = new T.Matrix4().makeScale(-1, 1, 1), twin = new T.SkinnedMesh(m.geometry, m.material);
        const other = b.map(o => b.find(x => x.name === o.name.replace(/^Left/, 'Right')));
        const back = b.map((o, i) => other[i].matrixWorld.clone().invert().multiply(flip).multiply(o.matrixWorld).multiply(m.skeleton.boneInverses[i]));
        twin.frustumCulled = false; twin.castShadow = twin.receiveShadow = true; twin.scale.x = -1; m.parent.add(twin); twin.updateMatrixWorld(true); twin.bind(new m.skeleton.constructor(other, back), new T.Matrix4());
      }
    }
    feet = ['Left', 'Right'].map(k => ['Foot', 'ToeBase'].map(n => g.scene.getObjectByName(k + n))); for (const [heel] of feet) heel.userData.stands = heel.getWorldPosition(at).y;
    skull = g.scene.getObjectByName('Head'); bare.copy(skull.quaternion);
    const glow = new T.PointLight(0x5cff3a, .0035, .5); glow.position.copy(skull.worldToLocal(new T.Vector3(0, .88, .40))); skull.add(glow);      // his face lights what comes near it
    mixer = new T.AnimationMixer(g.scene); for (const c of g.animations) clips[c.name] = mixer.clipAction(c);
    wear(); size(); host.setAttribute('data-3d', ''); document.querySelector('.lw-credit')?.insertAdjacentHTML('beforeend', CREDIT); window.__mascot = { part, worn, wear, clips, skull, cam, man, scene, lamps, turn: v => { yaw = v; spin = 0; dirty = true; }, info: gl.info };
    requestAnimationFrame(tick);
  }, undefined, e => { console.warn('mascot3d: the model did not load', e); canvas.remove(); grip.remove(); });
}
if (host && bot) { document.head.append(css); host.append(canvas, grip); try { start(); } catch (e) { console.warn('mascot3d: no WebGL, the picture stays', e); canvas.remove(); grip.remove(); } }
