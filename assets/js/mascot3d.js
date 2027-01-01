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

const host = document.getElementById('sx-mascot');
const bot = host && host.querySelector('.sx-mascot-bot');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* --- what he owns ----------------------------------------------------------
   show: the meshes (his own arms and thighs are only on with a short sleeve or a
   short leg: what is not shown cannot come through the cloth). paint: cloth name -> colour, for the same cut in another
   colour. */
const WARDROBE = {
  Pose: [{ name: 'Stand', clip: 'Stand' }, { name: 'Sit', clip: 'Sit' }, { name: 'Wave', clip: 'Wave', look: .45 }, { name: 'Dab', clip: 'Dab', look: .15 }],   // look: how far his head may follow the pointer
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
/* FRAME is the part of the world he stands in: 1 wide, 1.34 high, its lower edge
   just under the ledge. ROOM is what is drawn round it, in the same measure: arms
   at the sides, and below the ledge for his legs when he sits on it. */
const FRAME = 1.34, ROOM = { side: .2, top: .02, below: .34 }, WIDE = 1 + 2 * ROOM.side, HIGH = FRAME + ROOM.top + ROOM.below;
const canvas = document.createElement('canvas');
canvas.className = 'sx-mascot-3d';
canvas.setAttribute('role', 'img');
canvas.setAttribute('aria-label', 'The mascot in 3D. Drag to turn him round.');
const grip = document.createElement('div'); grip.className = 'sx-mascot-grip';      // what you drag: him, not the empty room round him
const css = document.createElement('style');
css.textContent = `
  .sx-mascot { --him: 98%; --him-x: -6%; }
  .sx-mascot-grip { position: absolute; left: var(--him-x); bottom: 69.3%; width: var(--him); aspect-ratio: 1 / ${FRAME}; cursor: grab; touch-action: pan-y; }
  .sx-mascot-grip:active { cursor: grabbing; }
  .sx-mascot-3d { position: absolute; left: calc(var(--him-x) - var(--him) * ${ROOM.side}); bottom: 69.3%; width: calc(var(--him) * ${WIDE}); aspect-ratio: ${WIDE} / ${HIGH}; translate: 0 ${ROOM.below / HIGH * 100}%; pointer-events: none; opacity: 0; transition: opacity .5s; }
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

function start() {
  const gl = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  gl.outputColorSpace = T.SRGBColorSpace; gl.toneMapping = T.NoToneMapping; gl.setClearColor(0, 0);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(20, 1 / FRAME, .5, 12);
  const man = new T.Group(); scene.add(man);
  /* The same lamps he was lit by in Blender: a warm key high on one side, a cool
     fill low on the other, and two behind to draw his edges off the dark page. */
  const lamp = (c, i, x, y, z) => { const l = new T.DirectionalLight(c, i); l.position.set(x, y, z); scene.add(l); };
  scene.add(new T.HemisphereLight(0xfffaf5, 0xa88d80, 1.7));
  lamp(0xfff1e0, 2.9, -1.5, 2.6, 2.3); lamp(0xeef0ff, .8, 2.4, .9, 2.0); lamp(0xffe9dc, 1.2, -1.9, 1.5, -1.7); lamp(0xdfe6ff, 1.4, 1.9, 1.5, -1.6);

  const part = {}, pixels = new Uint8Array(44 * 32 * 4), screen = new T.DataTexture(pixels, 44, 32, T.RGBAFormat);
  screen.colorSpace = T.SRGBColorSpace;
  let base = [];
  const draw = (list, shut) => {
    for (let i = 0; i < pixels.length; i += 4) pixels.set([3, 4, 6, 255], i);
    for (const [x, y, w, h] of list) for (let v = y; v < y + h; v++) for (let u = x; u < x + w; u++) if (!shut || y > 20 || v === y + (h >> 1)) pixels.set([108, 255, 46, 255], (v * 44 + u) * 4);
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
  let mixer, skull, current = null, look = 1;
  const clips = {}, pose = it => {
    const a = clips[it.clip]; look = it.look ?? 1; if (!a || a === current) return;
    a.reset().play(); if (calm) { if (current) current.stop(); a.time = a.getClip().duration / 2; } else if (current) { current.fadeOut(.45); a.fadeIn(.45); }
    current = a; dirty = true;
  };
  const bare = new T.Quaternion(), q = new T.Quaternion(), up = new T.Quaternion(), turn = new T.Euler(0, 0, 0, 'YXZ');

  /* --- turning him, and where he looks ------------------------------------ */
  const REST = .30; let yaw = REST, spin = 0, held = null, lookX = 0, lookY = 0, hx = 0, hy = 0, dirty = true, seen = true, blink = 3, last = 0;
  grip.addEventListener('pointerdown', e => { held = e.clientX; grip.setPointerCapture(e.pointerId); });
  grip.addEventListener('pointermove', e => { if (held !== null) { spin = (e.clientX - held) * .014; yaw += spin; held = e.clientX; dirty = true; } });
  for (const t of ['pointerup', 'pointercancel']) grip.addEventListener(t, () => { held = null; });
  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    const r = grip.getBoundingClientRect(); lookX = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / (innerWidth * .45))); lookY = Math.max(-1, Math.min(1, (e.clientY - r.top - r.height * .3) / (innerHeight * .6)));
  }, { passive: true });
  const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w) return; gl.setPixelRatio(Math.min(2, devicePixelRatio || 1)); gl.setSize(w, h, false); dirty = true; };
  new ResizeObserver(size).observe(canvas);
  const D = FRAME / 2 / Math.tan(10 * Math.PI / 180); cam.position.set(0, .48, D); cam.lookAt(0, .645, 0); cam.setViewOffset(1, FRAME, -ROOM.side, -ROOM.top, WIDE, HIGH);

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
    const dt = Math.min(.05, (now - last) / 1000), t = now / 1000; last = now;
    if (held === null && Math.abs(spin) > .0005) { yaw += spin; spin *= .93; dirty = true; }
    const face = Math.cos(yaw), tx = face > 0 ? (lookX * .62 * face - (yaw - Math.round(yaw / 6.2832) * 6.2832) * .25) * look : 0, ty = face > 0 ? lookY * .22 * look : 0, k = calm ? 1 : 1 - Math.exp(-dt * 6);
    hx += (tx - hx) * k; hy += (ty - hy) * k;
    blink -= dt; if (!calm && blink < 0) { const shut = blink > -.13; if (shut !== tick.shut) draw(base, tick.shut = shut); if (!shut) blink = 2.5 + Math.random() * 3; }
    if (calm && !dirty && Math.abs(tx - hx) < .001) return;
    /* The mixer leaves a bone alone while its value stays the same, so last frame's head turn has to come off first, or the turns pile up. */
    skull.quaternion.copy(bare); mixer.update(calm ? 0 : dt); bare.copy(skull.quaternion); man.rotation.y = 0; man.updateMatrixWorld(true);
    /* his own head turn comes on top of the pose: turned in the room, not in the bone's own axes */
    skull.parent.getWorldQuaternion(up); q.setFromEuler(turn.set(hy, hx, calm ? 0 : Math.sin(t * .8) * .018)); skull.quaternion.premultiply(q.multiply(up)).premultiply(up.invert());
    man.rotation.y = yaw;
    gl.render(scene, cam); dirty = false;
  };

  new T.GLTFLoader().load('public/models/mascot.glb', g => {
    const all = new Set(Object.values(WARDROBE).flat().flatMap(it => [...(it.show || []), it.straps]).concat(ALWAYS));
    g.scene.traverse(o => { if (all.has(o.name) && !part[o.name]) part[o.name] = o; });
    for (const n in part) part[n].traverse(m => {
      if (!m.isMesh) return;
      m.material = m.material.clone(); m.material.userData = { cloth: m.material.name, own: m.material.color.clone() }; m.frustumCulled = false;
      m.material.sheen = 0;                     // cloth fuzz: fine in Blender, here it only greys the dark pieces
      if (/^Screen/.test(m.material.name)) m.material = new T.MeshStandardMaterial({ name: 'Screen', color: 0, roughness: .2, emissive: 0xffffff, emissiveMap: screen, userData: m.material.userData });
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
        twin.frustumCulled = false; twin.scale.x = -1; m.parent.add(twin); twin.updateMatrixWorld(true); twin.bind(new m.skeleton.constructor(other, back), new T.Matrix4());
      }
    }
    skull = g.scene.getObjectByName('Head'); bare.copy(skull.quaternion); mixer = new T.AnimationMixer(g.scene); for (const c of g.animations) clips[c.name] = mixer.clipAction(c);
    wear(); size(); host.setAttribute('data-3d', ''); document.querySelector('.lw-credit')?.insertAdjacentHTML('beforeend', CREDIT); window.__mascot = { part, worn, wear, clips, skull, turn: v => { yaw = v; spin = 0; dirty = true; }, info: gl.info };
    requestAnimationFrame(tick);
  }, undefined, e => { console.warn('mascot3d: the model did not load', e); canvas.remove(); grip.remove(); });
}
if (host && bot) { document.head.append(css); host.append(canvas, grip); try { start(); } catch (e) { console.warn('mascot3d: no WebGL, the picture stays', e); canvas.remove(); grip.remove(); } }
