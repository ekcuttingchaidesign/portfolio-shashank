/* ============================================================================
   Holiday snow.

   Loaded only in season (the switch is in <head>, the dates are there too).
   The snow obeys the headline: the magnet pulls it, the thumbs-down pushes it
   away, the camera stops it in mid-air. It also settles for as long as somebody
   stays: on the nav, the green blocks and the robot, who has a hat for it. The
   9 to 5 clock is buried by the hours it counts, and the closing line reads the
   depth back. The why of all of it is in docs/holiday-snow.md.

   It owns no part of the page. sections.js tells it how far the approach has
   run (SX.approach) and which sentence is up (SX.sentence), outside.js tells it
   the hour on the clock (SX.hour), and everything else is read off elements
   that are already there.

   Same loop discipline as the rest: one rAF, parked when nothing is moving.
   ========================================================================== */

(() => {
  'use strict';

  const SX = window.SX = window.SX || {};
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const heroLayer = document.getElementById('sx-hero-layer');
  const field     = document.getElementById('sx-hero-field');
  const faceEl    = document.getElementById('sx-face');
  const nav       = document.getElementById('sx-nav');
  const resume    = document.getElementById('sx-resume');
  const level     = document.getElementById('sx-cc');
  if (!heroLayer || !field || !nav) return;

  const TAU = Math.PI * 2;
  const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const lerp = (a, b, t) => a + (b - a) * t;
  const seg = (p, a, b) => clamp01((p - a) / (b - a));
  const smooth = t => t * t * (3 - 2 * t);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const dprOf = () => Math.min(devicePixelRatio || 1, 2);

  /* --- the loop ----------------------------------------------------------- */
  const jobs = [];
  let raf = 0, last = 0;
  function frame(now) {
    raf = 0;
    /* A long gap is a tab that was away, not a second of weather. */
    const dt = Math.min((now - last) / 1000, .05);
    last = now;
    let live = false;
    for (const job of jobs) if (job(dt, now)) live = true;
    if (live) wake();
  }
  function wake() {
    if (raf || document.hidden) return;
    if (performance.now() - last > 100) last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange', wake);

  /* --- the flake, drawn once ---------------------------------------------- */
  function sprite(size, draw) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    draw(c.getContext('2d'), size);
    return c;
  }
  const dot = rgb => sprite(48, (g, s) => {
    const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    r.addColorStop(0, `rgba(${rgb},1)`);
    r.addColorStop(.42, `rgba(${rgb},.92)`);
    r.addColorStop(.7, `rgba(${rgb},.28)`);
    r.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = r;
    g.fillRect(0, 0, s, s);
  });
  const SNOW = dot('240,246,255'), EMBER = dot('224,84,42');
  /* What a flake is once it holds still long enough to be looked at. */
  const CRYSTAL = sprite(96, (g, s) => {
    g.translate(s / 2, s / 2);
    g.strokeStyle = '#f3f8ff';
    g.lineCap = 'round';
    g.lineWidth = s * .042;
    const R = s * .45;
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      g.moveTo(0, 0); g.lineTo(0, -R);
      for (const [at, len] of [[.42, .27], [.7, .2]]) {
        g.moveTo(-R * len, -R * (at + len * .8));
        g.lineTo(0, -R * at);
        g.lineTo(R * len, -R * (at + len * .8));
      }
      g.stroke();
      g.rotate(TAU / 6);
    }
  });

  /* ==========================================================================
     1 · THE SKY
     ==========================================================================
     The approach's specks and the snowfall are one set of flakes. During the
     approach the camera travels, so a flake's screen position is scaled away
     from the vanishing point by the change in its depth, which is the same
     projection paintDust in sections.js draws. As the camera stops, `fall`
     comes up and gravity takes over from travel. Nothing is swapped: a speck
     that was flying at you is the flake that then drifts down.
     ======================================================================== */
  const COUNT = innerWidth < 860 ? 120 : 240;
  const NEAR = .07, FAR = 1, LOOPS = 6.2, TRAIL = .055;   /* paintDust's own */
  const FALL_FROM = .52;        /* of the approach: where gravity comes in */
  const FRONT_Z = .3;           /* nearer than this falls in front of the type */
  const DRAG = 2.2;             /* how fast a flake gives up a push, per second */

  /* The three objects. Points are fractions of the object's own box, read off
     the art: the two pole faces, the middle of the sign, the flash window. */
  const POLES = [[.65, .43], [.43, .66]];
  const SIGN  = [.52, .3];
  const FLASH = [.41, .27];
  const FACING = Math.PI / 4;   /* the way both pole faces look: down and right */
  const FULL_POLE = 20;         /* filings on each; more hides the cursors */
  /* How far into the change each one acts: as the object resolves, and for the
     camera once it has landed, because a shutter goes off when you are ready. */
  const ACTS_AT = [.6, .72, 1];

  if (!reduced) {
    const canvas = after => {
      const c = document.createElement('canvas');
      c.className = 'hs-sky';
      c.setAttribute('aria-hidden', 'true');
      after.after(c);
      return c;
    };
    const back  = canvas(field);
    const front = canvas(heroLayer.lastElementChild);
    const B = back.getContext('2d'), F = front.getContext('2d');

    let W = 0, H = 0, unit = 1;   /* unit: flakes come down a little on a phone */
    const size = () => {
      const d = dprOf();
      W = heroLayer.clientWidth; H = heroLayer.clientHeight;
      unit = Math.max(.74, Math.min(1, W / 1200));
      for (const [c, g] of [[back, B], [front, F]]) {
        c.width = Math.round(W * d); c.height = Math.round(H * d);
        g.setTransform(d, 0, 0, d, 0, 0);
      }
    };
    size();
    addEventListener('resize', () => { size(); wake(); }, { passive: true });

    const flakes = Array.from({ length: COUNT }, (_, i) => {
      const a = rnd(0, TAU), r = .1 + Math.pow(Math.random(), .55) * 1.25;
      return {
        X: Math.cos(a) * r, Y: Math.sin(a) * r * .7,     /* where the approach puts it */
        x: 0, y: 0, vx: 0, vy: 0, z: Math.random(),
        s: rnd(.7, 1.15), warm: i % 3 === 0,
        sway: rnd(6, 20), rate: rnd(.5, 1.3), ph: rnd(0, TAU), turn: rnd(0, TAU),
        born: 1,            /* fades in from 0; negative is a wait */
        pole: i % 2, held: 0, along: rnd(-.1, .1), fan: rnd(-.35, .35)
      };
    });

    const load = [0, 0];       /* filings standing on each pole */
    const nearOf = z => NEAR + z * (FAR - NEAR);
    const travelAt = p => (1 - Math.pow(1 - p, 2.2)) * LOOPS;
    function project(f) {
      const k = Math.min(W, H) * .92 / nearOf(f.z);
      f.x = W / 2 + f.X * k; f.y = H * .46 + f.Y * k;
      f.vx = f.vy = 0;
      if (f.held) { f.held = 0; load[f.pole]--; }
    }
    flakes.forEach(project);

    let travelled = 0, count = COUNT, blank = true;
    let slow = 0, frames = 0;

    /* What the sentence is asking for, and since when. */
    let mood = -1, moodAt = 0, still = 0, sharp = 0, flashed = 0;
    SX.onSentence = (i, ms) => {
      if (mood === 0) letGo();
      mood = i;
      moodAt = performance.now() + (i < 0 ? 0 : ms ? ms * ACTS_AT[i] : 600);
      flashed = 0;
      wake();
    };
    function letGo() {
      load[0] = load[1] = 0;
      for (const f of flakes) if (f.held) {
        f.held = 0; f.vx = rnd(-150, 150); f.vy = rnd(-130, 40);
      }
    }

    /* Where the object is, in the canvas's own pixels. */
    const box = { x: 0, y: 0, w: 0 };
    let boxAt = -1e9;
    function readBox(now) {
      if (!faceEl || now - boxAt < 120) return;
      boxAt = now;
      const r = faceEl.getBoundingClientRect(), o = back.getBoundingClientRect();
      box.x = r.left - o.left; box.y = r.top - o.top; box.w = r.width;
    }

    jobs.push(function sky(dt, now) {
      const p = SX.approach || 0;
      const amp = seg(p, 0, .34);
      const r = heroLayer.getBoundingClientRect();
      if (amp <= .002 || r.bottom <= 0 || r.top >= innerHeight) {
        if (!blank) { B.clearRect(0, 0, W, H); F.clearRect(0, 0, W, H); blank = true; }
        travelled = travelAt(p);
        return false;
      }
      blank = false;

      /* A machine that cannot keep up gets fewer flakes, not fewer frames. */
      slow += dt; frames++;
      if (frames === 90) {
        if (slow / frames > .026 && count > COUNT / 4) count = Math.round(count * .6);
        slow = frames = 0;
      }

      const fall = smooth(seg(p, FALL_FROM, 1));
      const t = (now - moodAt) / 1000;             /* seconds into the gesture */
      const acting = mood >= 0 && t >= 0 && fall > .9;
      if (acting) readBox(now);

      /* The camera. Time stops at once and starts again gently. */
      const freeze = acting && mood === 2;
      still += ((freeze ? 1 : 0) - still) * Math.min(1, dt * (freeze ? 26 : 3.2));
      sharp += ((freeze ? 1 : 0) - sharp) * Math.min(1, dt * (freeze ? 9 : 5));
      const step = dt * (1 - still);

      const T = travelAt(p), moved = T - travelled;
      travelled = T;

      const reach = Math.min(Math.max(W * .46, H * .34), 620);
      for (let i = 0; i < count; i++) {
        const f = flakes[i];

        if (moved) {
          const z = f.z - moved;
          if (z < 0 || z >= 1) { f.z = z - Math.floor(z); f.born = 1; project(f); }
          else {
            const k = nearOf(f.z) / nearOf(z);
            f.x = W / 2 + (f.x - W / 2) * k; f.y = H * .46 + (f.y - H * .46) * k;
            f.z = z;
          }
        }
        if (fall <= 0) continue;

        const close = (1 - f.z) * (1 - f.z);
        if (f.born < 1) f.born = Math.min(1, f.born + dt);

        /* The weather it goes back to when nothing is pushing it. */
        let ax = (Math.sin(now * .001 * f.rate + f.ph) * f.sway - f.vx) * DRAG;
        let ay = (20 + 66 * close - f.vy) * DRAG;

        if (acting && box.w && f.born > 0) {
          if (mood === 0) {
            const P = POLES[f.pole];
            const px = box.x + P[0] * box.w, py = box.y + P[1] * box.w;
            if (f.held) {
              /* Rooted along the pole's face, like a filing. */
              const k = Math.min(1, dt * 14), at = f.along * box.w;
              f.x += (px + at * Math.SQRT1_2 - f.x) * k;
              f.y += (py - at * Math.SQRT1_2 - f.y) * k;
              f.vx = f.vy = 0;
              continue;
            }
            const dx = px - f.x, dy = py - f.y, d = Math.hypot(dx, dy) || 1;
            const room = load[f.pole] < FULL_POLE;
            if (room && d < 20) { f.held = 1; load[f.pole]++; continue; }
            if (d < reach) {
              /* Sideways as well as in, opposite ways round the two poles, so
                 the paths bow the way field lines do. Once a pole is full the
                 rest feel it less, and curl past instead of piling on. */
              const q = 1 - d / reach;
              const pull = (700 + 2600 * q) * Math.min(1, t * 2.5) * (room ? 1 : .3);
              const bow = pull * (room ? .42 * (1 - q) : 1.1) * (f.pole ? 1 : -1);
              ax += (dx * pull - dy * bow) / d;
              ay += (dy * pull + dx * bow) / d;
            }
          } else if (mood === 1) {
            const dx = f.x - (box.x + SIGN[0] * box.w), dy = f.y - (box.y + SIGN[1] * box.w);
            const d = Math.hypot(dx, dy) || 1;
            /* One shove, travelling outward, and then a space nothing enters. */
            const wave = t * 1000;
            if (Math.abs(d - wave) < 70 && d < reach * 1.25) {
              const push = 5200 * (1 - d / (reach * 1.35));
              ax += dx / d * push; ay += dy / d * push;
            }
            const clear = box.w * 1.15;
            if (d < clear) {
              const push = 2600 * (1 - d / clear);
              ax += dx / d * push; ay += dy / d * push;
            }
          }
        }

        f.vx += ax * step; f.vy += ay * step;
        f.x += f.vx * step * fall; f.y += f.vy * step * fall;

        /* Out of the bottom and back in at the top. A flake the approach threw
           wide instead fades up somewhere in the frame, or the sky would be
           empty for the ten seconds the first ones take to come down. */
        if (f.y > H + 12) { f.y = rnd(-190, -12); f.x = rnd(0, W); f.vx = 0; f.vy = 20; }
        else if (fall > .25 && (f.x < -40 || f.x > W + 40 || f.y < -200)) {
          f.x = rnd(0, W); f.y = rnd(-10, H); f.vx = 0; f.vy = 20; f.born = -rnd(0, 1.2);
        }
      }

      paint(p, amp, fall);

      if (freeze) {
        if (!flashed) flashed = now;
        const a = .55 * Math.exp(-(now - flashed) / 130);
        if (a > .01) {
          const x = box.x + FLASH[0] * box.w, y = box.y + FLASH[1] * box.w;
          const R = box.w * 4;
          const g = F.createRadialGradient(x, y, 0, x, y, R);
          /* Falls off fast and then slowly, so the light has no edge to it. */
          g.addColorStop(0, `rgba(255,255,255,${a})`);
          g.addColorStop(.08, `rgba(244,248,255,${a * .55})`);
          g.addColorStop(.28, `rgba(240,246,255,${a * .22})`);
          g.addColorStop(.6, `rgba(240,246,255,${a * .055})`);
          g.addColorStop(1, 'rgba(240,246,255,0)');
          F.fillStyle = g;
          F.fillRect(x - R, y - R, R * 2, R * 2);
        }
      }
      return true;
    });

    function paint(p, amp, fall) {
      B.clearRect(0, 0, W, H); F.clearRect(0, 0, W, H);
      const cx = W / 2, cy = H * .46;
      const trail = TRAIL * (.1 + .9 * Math.pow(1 - p, 1.2)) * (1 - fall);
      B.lineCap = F.lineCap = 'round';

      for (let i = 0; i < count; i++) {
        const f = flakes[i];
        if (f.born <= 0) continue;
        const near = nearOf(f.z), close = (1 - f.z) * (1 - f.z);
        const r = lerp(Math.max(.4, Math.min(f.s * .7 / near, 2)), f.s * (.95 + 3.3 * close) * unit, fall);
        if (f.x < -60 || f.x > W + 60 || f.y < -20 || f.y > H + 60) continue;

        /* In flight a speck fades up out of the far plane and off at the lens.
           Falling, how bright it is is only how near it is. */
        const flying = clamp01((1 - f.z) * 4.5) * clamp01(f.z * 7);
        const a = amp * f.born * lerp(flying, .34 + .5 * (1 - f.z), fall);
        if (a <= .004) continue;
        const g = f.z < FRONT_Z || f.held ? F : B;

        if (f.held) {
          const l = box.w * (.03 + .035 * f.s), to = FACING + f.fan;
          g.globalAlpha = .95;
          g.strokeStyle = '#f0f6ff'; g.lineWidth = 1.5;
          g.beginPath();
          g.moveTo(f.x, f.y);
          g.lineTo(f.x + Math.cos(to) * l, f.y + Math.sin(to) * l);
          g.stroke();
          continue;
        }

        /* A streak while it is quick, whether the camera or the magnet is the
           reason, and a flake when it is not. */
        const k = near / (near + trail);
        const tx = (f.x - cx) * (1 - k) + f.vx * .03 * fall * (1 - still);
        const ty = (f.y - cy) * (1 - k) + f.vy * .03 * fall * (1 - still);
        const len = Math.hypot(tx, ty);
        if (len > r * 2.2) {
          const warm = f.warm ? 1 - fall : 0;
          const c = `${lerp(240, 224, warm) | 0},${lerp(246, 84, warm) | 0},${lerp(255, 42, warm) | 0}`;
          g.globalAlpha = 1;
          g.beginPath(); g.moveTo(f.x - tx, f.y - ty); g.lineTo(f.x, f.y);
          /* Bloom in flight only: against the type it turns a flake to a rod. */
          if (fall < 1) {
            g.strokeStyle = `rgba(${c},${(a * .16 * (1 - fall)).toFixed(3)})`; g.lineWidth = r * 3.6; g.stroke();
          }
          /* Pushed flakes trail off behind themselves rather than being bars. */
          const tail = g.createLinearGradient(f.x - tx, f.y - ty, f.x, f.y);
          tail.addColorStop(0, `rgba(${c},${(a * (1 - fall)).toFixed(3)})`);
          tail.addColorStop(1, `rgba(${c},${a.toFixed(3)})`);
          g.strokeStyle = fall > 0 ? tail : `rgba(${c},${a.toFixed(3)})`;
          g.lineWidth = r * lerp(1.1, 1.5, fall); g.stroke();
          continue;
        }

        const crystal = r > 1.6 * unit ? sharp : 0;
        if (crystal < 1) {
          const D = r * 2.9;
          g.globalAlpha = a * (1 - crystal);
          g.drawImage(SNOW, f.x - D / 2, f.y - D / 2, D, D);
          if (f.warm && fall < 1) {
            g.globalAlpha = a * (1 - fall);
            g.drawImage(EMBER, f.x - D / 2, f.y - D / 2, D, D);
          }
        }
        if (crystal > .02) {
          const D = r * 5.8 * (.75 + .25 * crystal);
          g.save();
          g.translate(f.x, f.y); g.rotate(f.turn);
          g.globalAlpha = Math.min(1, a * 1.35) * crystal;
          g.drawImage(CRYSTAL, -D / 2, -D / 2, D, D);
          g.restore();
        }
      }
      B.globalAlpha = F.globalAlpha = 1;
    }

    /* Take the approach over. The old field goes only now, with its
       replacement standing here, so a failed load leaves the page as it was. */
    const dust = document.getElementById('sx-dust');
    if (dust) dust.style.display = 'none';
    travelled = travelAt(SX.approach || 0);
    /* The scrub hands this over on every frame it runs, changed or not. */
    SX.dust = p => { if (p !== SX.approach) { SX.approach = p; wake(); } };
    if (SX.sentence >= 0) SX.onSentence(SX.sentence, 0);
    addEventListener('scroll', wake, { passive: true });
  }

  /* ==========================================================================
     2 · WHAT SETTLES
     ==========================================================================
     A height for every couple of pixels along the top of a thing. Flakes land
     and raise it, the pointer melts it, a hard scroll or a tap knocks it off.

     `o.shape(w, h)` says where that top is: `base(x)` is how far down the box
     the surface lies and `cap(x)` how much snow will stay on it there. With no
     shape it is a pill. The rest of `o` is what the nav has and a block does
     not: `glass` is snow you can see arriving, a pointer that melts it, and a
     white section it has to stay legible over.
     ======================================================================== */
  const FILL = 60;              /* seconds from bare to full, if left alone */
  const SIDE = 46, BELOW = 90;  /* room round it for what falls off */
  const HARD = 3.6;             /* px of scroll per ms that shakes it loose */

  const pointer = { x: -1e4, y: -1e4 };

  function pill(w, h) {
    const R = Math.min(h / 2, w / 2), seed = w * .013;
    const full = Math.max(7, Math.min(h * .25, 14));
    const in_ = x => Math.min(x, w - x);
    return {
      full,
      base: x => { const e = in_(x); return e < R ? R - Math.sqrt(Math.max(0, R * R - (R - e) * (R - e))) : 0; },
      /* None on the steep of the shoulder, all of it on the flat. */
      cap: x => full * lumps(x, seed) * smooth(seg(in_(x), R * .2, R * 1.15))
    };
  }
  const lumps = (x, seed) => .8 + .13 * Math.sin(x * .043 + seed) + .1 * Math.sin(x * .107 + seed * 3);

  function makeCap(el, o) {
    const { shape = pill, step: STEP = 2, drip = 1, glass = false, round = false, here = () => true } = o;
    const cv = document.createElement('canvas');
    cv.className = 'hs-cap';
    cv.setAttribute('aria-hidden', 'true');
    el.append(cv);
    const g = cv.getContext('2d');

    let w = 0, h = 0, up = 0, n = 0, full = 0, area = 1;
    let base, cap, lip, snow, next;
    let left = 0, top = 0;
    const falling = [], bits = [];
    let due = 0, wet = 0, white = 0, dirty = true, settle = 0, was = false;

    function measure() {
      const W = el.offsetWidth, H = el.offsetHeight;
      if (!W || !H || (W === w && H === h && n)) { place(); return; }
      const was = snow, wasN = n, wasCap = cap;
      w = W; h = H;
      const top_ = shape(w, h), seed = w * .013;
      full = top_.full;
      n = Math.ceil(w / STEP) + 1;
      base = new Float32Array(n); cap = new Float32Array(n); lip = new Float32Array(n);
      snow = new Float32Array(n); next = new Float32Array(n);
      area = 0;
      for (let i = 0; i < n; i++) {
        const x = Math.min(i * STEP, w);
        base[i] = top_.base(x);
        cap[i] = top_.cap(x);
        lip[i] = drip * (1.6 + .9 * Math.sin(x * .12 + seed) + .7 * Math.sin(x * .31 + seed * 2));
        area += cap[i] * STEP;
        /* A dusting to begin with, or whatever share it had before a resize. */
        const j = wasN ? Math.min(wasN - 1, Math.round(i / n * wasN)) : 0;
        snow[i] = cap[i] * (was ? was[j] / Math.max(wasCap[j], .1) : reduced ? .6 : .16);
      }
      /* What arrives on the nav is seen coming, from as high as there is room. */
      const above = glass ? parseFloat(getComputedStyle(el).top) || 60 : 40;
      up = Math.round(Math.min(Math.max(above, 24), 64));
      const d = dprOf(), CW = w + SIDE * 2, CH = up + h + BELOW;
      cv.width = Math.round(CW * d); cv.height = Math.round(CH * d);
      cv.style.width = CW + 'px'; cv.style.height = CH + 'px';
      /* Off the padding box, which is inside the pill's border. */
      cv.style.left = -SIDE - el.clientLeft + 'px';
      cv.style.top = -up - el.clientTop + 'px';
      g.setTransform(d, 0, 0, d, SIDE * d, up * d);
      place();
      dirty = true;
    }
    function place() {
      const r = el.getBoundingClientRect();
      left = r.left; top = r.top;
    }

    const depthAt = x => { const i = Math.round(x / STEP); return i < 0 || i >= n ? 0 : snow[i]; };
    const baseAt  = x => { const i = Math.round(x / STEP); return i < 0 || i >= n ? h / 2 : base[i]; };

    function land(x, amount) {
      const mid = x / STEP;
      for (let i = Math.max(0, Math.floor(mid - 7)); i <= Math.min(n - 1, mid + 7); i++) {
        const q = (i - mid) / 3;
        snow[i] = Math.min(cap[i], snow[i] + amount * Math.exp(-q * q));
      }
      dirty = true;
    }

    /* Knock it off: everything, or what is within `span` of x. `lift` is which
       way the air is going, up for a page scrolled down. */
    function shed(x, span, lift) {
      if (!n || reduced || !here()) return;
      let lost = 0;
      for (let i = 0; i < n; i++) {
        const q = span ? clamp01(1 - Math.abs(i * STEP - x) / span) : 1;
        const take = snow[i] * .85 * Math.min(1, q * 2);
        if (take < .3) continue;
        lost += take * STEP;
        snow[i] -= take;
        if (bits.length < 220 && Math.random() < take * .075) {
          bits.push({
            x: i * STEP, y: base[i] - snow[i] - rnd(0, take),
            vx: rnd(-70, 70), vy: lift * rnd(30, 170) - rnd(0, 40),
            r: rnd(.8, 2.6), life: 1, fade: rnd(.7, 1.3), drop: 0
          });
        }
      }
      if (lost) { dirty = true; wake(); }
    }

    function job(dt, now) {
      if (!n || !here()) return false;
      const c = glass && level && level.getBoundingClientRect();
      const mid = top + h / 2;
      const onWhite = !!c && c.top < mid && c.bottom > mid;
      const shade = onWhite ? 1 : 0;
      if (white !== shade) {
        white = reduced ? shade : white + Math.sign(shade - white) * Math.min(Math.abs(shade - white), dt * 5);
        dirty = true;
      }
      if (reduced) { if (dirty) draw(); dirty = false; return false; }

      /* --- the pointer's warmth --- */
      const px = pointer.x - left;
      const off = Math.max(top - pointer.y, pointer.y - (top + h), 0);
      const warmth = glass && px > -60 && px < w + 60 ? clamp01(1 - off / 70) : 0;
      if (warmth > 0) {
        for (let i = 0; i < n; i++) {
          if (snow[i] <= .02) continue;
          const q = (i * STEP - px) / 44;
          const take = Math.min(snow[i], warmth * Math.exp(-q * q) * 30 * dt);
          if (take < .001) continue;
          snow[i] -= take; wet += take * STEP; dirty = true;
        }
        if (wet > 60) {
          wet = 0;
          const x = Math.max(h * .4, Math.min(w - h * .4, px + rnd(-22, 22)));
          bits.push({ x, y: h - baseAt(x), vx: 0, vy: 12, r: 1.5, life: 1, fade: .8, drop: 1 });
        }
      }

      /* --- what is coming down --- */
      let have = 0;
      for (let i = 0; i < n; i++) have += snow[i] * STEP;
      const room = 1 - have / area;
      const perSec = w / 34;
      if (!glass) {
        /* On a block there is a whole sky of it already: the pile just grows,
           four times a second, because nobody can see it do so any finer. */
        due += dt;
        if (room > .03 && due > .25) {
          for (let i = 0; i < n; i++) snow[i] = Math.min(cap[i], snow[i] + cap[i] * due / FILL * rnd(.4, 1.6));
          due = 0; dirty = true;
        }
      } else if (room > .03 && !onWhite) {
        due += dt * perSec;
        while (due > 1) {
          due--;
          const x = rnd(h * .15, w - h * .15);
          if (depthAt(x) > cap[Math.round(x / STEP)] * .97) continue;
          falling.push({ x, y: -up - 4, vx: rnd(-7, 7), vy: rnd(38, 74), r: rnd(.9, 2) });
        }
      }
      /* Each one brings its share of a full load; faster early, when it shows. */
      const share = area / (FILL * perSec) / (STEP * 5.32) * (.6 + room);
      for (let i = falling.length - 1; i >= 0; i--) {
        const f = falling[i];
        f.x += f.vx * dt; f.y += f.vy * dt;
        if (f.y >= baseAt(f.x) - depthAt(f.x)) { land(f.x, share); falling.splice(i, 1); }
      }

      /* Steep sides slump, so a melted notch closes from its edges. It takes a
         few frames after the last change to finish. */
      settle = dirty ? 20 : Math.max(0, settle - 1);
      if (settle) {
        for (let i = 0; i < n; i++) {
          const a = snow[Math.max(0, i - 1)], b = snow[Math.min(n - 1, i + 1)];
          next[i] = Math.min(cap[i], snow[i] + ((a + b) / 2 - snow[i]) * Math.min(.5, dt * 5));
        }
        [snow, next] = [next, snow];
      }
      dirty = false;

      for (let i = bits.length - 1; i >= 0; i--) {
        const b = bits[i];
        b.vy += (b.drop ? 520 : 360) * dt;
        b.vx *= 1 - dt * 1.4;
        b.x += b.vx * dt; b.y += b.vy * dt;
        b.life -= dt * b.fade;
        if (b.life <= 0) bits.splice(i, 1);
      }

      const moving = settle > 0 || falling.length > 0 || bits.length > 0 || was;
      if (moving) draw();
      was = settle > 0 || falling.length > 0 || bits.length > 0;
      return moving || (room > .03 && !onWhite) || white !== shade;
    }

    function draw() {
      g.clearRect(-SIDE, -up, w + SIDE * 2, up + h + BELOW);

      let i = 0;
      while (i < n) {
        while (i < n && snow[i] < .45) i++;
        const a = i;
        while (i < n && snow[i] >= .45) i++;
        if (i - a > 2) drift(a, i - 1);
      }

      g.fillStyle = white > .5 ? '#a9bdd6' : '#eef4ff';
      for (const f of falling) {
        g.globalAlpha = .85 * clamp01((f.y + up) / 14);
        g.beginPath(); g.arc(f.x, f.y, f.r, 0, TAU); g.fill();
      }
      for (const b of bits) {
        g.globalAlpha = clamp01(b.life * 1.6) * (b.drop ? .75 : .95);
        g.beginPath();
        if (b.drop) g.ellipse(b.x, b.y, b.r * .8, b.r * 1.6, 0, 0, TAU);
        else g.arc(b.x, b.y, b.r, 0, TAU);
        g.fill();
      }
      g.globalAlpha = 1;
    }

    /* One unbroken run of snow, from column a to column b. */
    function drift(a, b) {
      const over = i => lip[i] * Math.min(1, snow[i] / 4);
      const path = (dy) => {
        g.beginPath();
        g.moveTo(a * STEP, base[a] + dy);
        for (let i = a; i <= b; i++) g.lineTo(i * STEP, base[i] - snow[i] + dy);
        g.lineTo(b * STEP, base[b] + dy);
        for (let i = b; i >= a; i--) g.lineTo(i * STEP, base[i] + over(i) + dy);
        g.closePath();
      };
      /* Its own shadow on the glass, so it lies on the pill and not over it. */
      path(1.6); g.fillStyle = 'rgba(8,14,26,.42)'; g.fill();
      path(0);
      /* The shade is by height, which only means anything on something level. */
      if (round) g.fillStyle = '#f1f6ff';
      else {
        const s = g.createLinearGradient(0, -full, 0, 5);
        s.addColorStop(0, '#ffffff');
        s.addColorStop(.62, '#e6eef9');
        s.addColorStop(1, '#b4c7df');
        g.fillStyle = s;
      }
      g.fill();
      /* On the white level white has no edge, so it is given one. */
      if (white > 0) {
        g.beginPath();
        for (let i = a; i <= b; i++) g.lineTo(i * STEP, base[i] - snow[i]);
        g.strokeStyle = `rgba(120,146,182,${(.7 * white).toFixed(3)})`;
        g.lineWidth = 1.2; g.stroke();
      }
    }

    measure();
    if ('ResizeObserver' in window) new ResizeObserver(() => { measure(); wake(); }).observe(el);
    addEventListener('resize', () => { measure(); wake(); }, { passive: true });
    jobs.push(job);
    wake();
    return {
      shed,
      near: (x, y, by) => { place(); return x > left - by && x < left + w + by && y > top - by && y < top + h + by; },
      at: x => x - left
    };
  }

  /* The pill arrives on the hero's clock, and there is nothing to settle on
     until it has. Under reduced motion it is simply there. */
  const caps = [nav, resume].filter(Boolean).map(el => makeCap(el, {
    glass: true,
    here: () => reduced || parseFloat(el.style.getPropertyValue('--t')) > .6
  }));

  /* A mouse is warm. A finger is not there until it lands, so it knocks. */
  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    pointer.x = e.clientX; pointer.y = e.clientY;
    if (caps.some(c => c.near(e.clientX, e.clientY, 70))) wake();
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { pointer.x = pointer.y = -1e4; });
  addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') return;
    for (const c of caps) if (c.near(e.clientX, e.clientY, 18)) c.shed(c.at(e.clientX), 64, 0);
  }, { passive: true });

  let y0 = scrollY, t0 = performance.now(), calm = 0;
  addEventListener('scroll', () => {
    const now = performance.now(), dt = now - t0, dy = scrollY - y0;
    if (dt < 12) return;
    t0 = now; y0 = scrollY;
    if (dt < 120 && now > calm && Math.abs(dy) / dt > HARD) {
      calm = now + 900;
      for (const c of caps) c.shed(0, 0, dy > 0 ? -1 : 1);
    }
    wake();
  }, { passive: true });

  /* ==========================================================================
     3 · THE ROBOT AND WHAT IT SITS ON
     ==========================================================================
     The hat is one render (tools/render-beanie.py) worn by both stills of the
     robot, so it is placed in fractions of each one's own box. `turn` is the
     lean of the head it is on.
     ======================================================================== */
  const div = (cls, ...kids) => {
    const d = document.createElement('div');
    d.className = cls;
    d.setAttribute('aria-hidden', 'true');
    d.append(...kids);
    return d;
  };
  function hat(left, top, width, turn) {
    const img = new Image(360, 291);
    img.alt = ''; img.decoding = 'async';
    /* Its pixels are read below, and a preview host may send it from elsewhere. */
    img.crossOrigin = 'anonymous';
    img.src = 'public/img/beanie.webp';
    const d = div('hs-hat', img);
    d.style.cssText = `left:${left}%;top:${top}%;width:${width}%;rotate:${turn}deg`;
    return { el: d, img };
  }
  const loaded = (img, then) => {
    if (img.complete && img.naturalWidth) then();
    else img.addEventListener('load', then, { once: true });
  };

  const mascot = document.getElementById('sx-mascot');
  const bot = mascot && mascot.querySelector('.sx-mascot-bot');
  const ledge = mascot && mascot.querySelector('.sx-mascot-ledge');
  /* Only while the hero is on screen, and only once the robot has arrived. */
  let heroSeen = true;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => { heroSeen = e.isIntersecting; wake(); }).observe(heroLayer);
  }
  const seated = () => reduced || (heroSeen && parseFloat(mascot.style.getPropertyValue('--t')) > .6);

  if (bot) loaded(bot, () => {
    const worn = hat(24.57, -14.67, 42.83, 9);
    /* .hs-head shares the robot's own rule, hover and all, so the hat cannot
       come off when it rocks. Inside it the mirroring is undone. */
    bot.after(div('hs-head', div('hs-flip', worn.el)));

    /* Along the ledge's top edge: flat for 167 of its 219, then round the
       corner. Behind the robot, because it is sitting in it. */
    const bed = div('hs-ledge');
    ledge.after(bed);
    const piles = [makeCap(bed, {
      here: seated, drip: 2.2,
      shape: w => {
        const full = Math.max(4, w * .062), end = w * .766;
        return { full, base: x => Math.max(0, (x - end) * 1.4), cap: x => full * lumps(x, 1) * smooth(seg(end + 3 - x, 0, 16)) };
      }
    })];

    /* On the hat it settles wherever the hat is level enough to hold it. The
       top of the thing is read off its own pixels. */
    loaded(worn.img, () => {
      const W = 90, H = Math.round(W * 291 / 360), c = document.createElement('canvas');
      c.width = W; c.height = H;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(worn.img, 0, 0, W, H);
      const px = g.getImageData(0, 0, W, H).data, edge = [];
      for (let x = 0; x < W; x++) {
        let y = 0;
        while (y < H - 1 && px[(y * W + x) * 4 + 3] < 128) y++;
        edge.push(y / H);
      }
      const at = u => edge[Math.max(0, Math.min(W - 1, Math.round(u * (W - 1))))];
      piles.push(makeCap(worn.el, {
        here: seated, step: 1, drip: .8, round: true,
        shape: (w, h) => {
          const full = Math.max(2.5, w * .07);
          /* The gentler side of the two, so it banks up against the pompom. */
          const steep = u => Math.min(Math.abs(at(u + .05) - at(u)), Math.abs(at(u) - at(u - .05))) * h / (w * .05);
          return { full, base: x => at(x / w) * h + 1, cap: x => {
            const u = x / w, side = seg(Math.min(u, 1 - u), .05, .16);
            return full * lumps(x * 3, 2) * side * smooth(clamp01(2.1 - steep(u) * 1.5));
          } };
        }
      }));
    });

    /* Being pointed at is being nudged, and all of it comes off. */
    const nudge = () => { for (const p of piles) p.shed(0, 0, 0); };
    const say = document.getElementById('sx-mascot-say');
    const LINES = [
      'Careful, that was my snow.',
      'Yes, I wear it indoors.',
      'Still shipping. Slower.',
      'The office shuts at 5. Scroll down.',
      'It took a minute to pile up.'
    ];
    let said = -1;
    if (say) say.textContent = LINES[0];
    mascot.addEventListener('pointerenter', () => {
      nudge();
      if (say) say.textContent = LINES[said = (said + 1) % LINES.length];
    });
    mascot.addEventListener('pointerdown', nudge);
  });

  /* --- the two blocks opposite ---------------------------------------------
     Both are <img>, moved by three different hands at once (the arrival, the
     departure and the drift), so nothing can be laid over them that would stay
     put. The snow goes inside the picture instead: the same SVG with a frosting
     over each face that looks up, re-issued a little deeper as time passes. */
  const stay = (() => {         /* seconds this tab has actually been looked at */
    let had = 0, from = document.hidden ? 0 : performance.now();
    document.addEventListener('visibilitychange', () => {
      const now = performance.now();
      if (document.hidden) { if (from) had += now - from; from = 0; } else from = now;
    });
    return () => (had + (from ? performance.now() - from : 0)) / 1000;
  })();

  /* Each face as [back edge from, to, front edge to, from]. The snow bulges off
     the back edge by a little and hangs over the front one by more. */
  const FACES = {
    '.sx-ushape': [
      [18.07, 208.22, 225.5, 0, 249.4, 29.6, 55.54, 220.24],
      [78.88, 295.9, 151.7, 223.07, 196.26, 228.02, 118.48, 305.8]
    ],
    '.sx-side-block': [[0, 31.5, 31, 0, 69, 14.5, 41.5, 43]]
  };
  function frosting(f, k, size) {
    const [ax, ay, bx, by, cx, cy, dx, dy] = f;
    const run = (x0, y0, x1, y1, nx, ny, amp, seed) => {
      const L = Math.hypot(x1 - x0, y1 - y0), N = Math.max(4, Math.round(L / (size * 2.4)));
      let out = '';
      for (let i = 0; i <= N; i++) {
        const t = i / N, end = Math.min(1, Math.min(t, 1 - t) * 5);
        const d = amp * end * (.62 + .38 * Math.sin(i * 1.7 + seed) + .22 * Math.sin(i * 3.1 + seed * 2));
        out += `${(lerp(x0, x1, t) + nx * d).toFixed(1)} ${(lerp(y0, y1, t) + ny * d).toFixed(1)} `;
      }
      return out;
    };
    const back = run(ax, ay, bx, by, -.7, -.7, size * .5 * k, 1);
    const front = (extra) => run(cx, cy, dx, dy, .35, .94, size * k * 1.5 + extra, 4);
    return `<g opacity="${Math.min(1, .78 + k * .4).toFixed(2)}">` +
      `<polygon fill="#A9C0DB" points="${back}${front(size * .34 * k)}"/>` +
      `<polygon fill="#F4F8FF" points="${back}${front(0)}"/></g>`;
  }
  for (const [sel, faces] of Object.entries(FACES)) {
    const img = document.querySelector(sel);
    if (!img) continue;
    fetch(img.getAttribute('src')).then(r => r.ok ? r.text() : Promise.reject()).then(svg => {
      const size = sel === '.sx-ushape' ? 5.4 : 3.6;
      const deep = reduced ? .7 : 0;
      let at = -1;
      const lay = () => {
        /* Twelve depths over the same minute the nav takes. */
        const k = deep || Math.min(1, .25 + Math.floor(stay() / FILL * 12) / 12);
        if (k === at || !heroSeen) return;
        at = k;
        const next = new Image();
        next.src = 'data:image/svg+xml,' + encodeURIComponent(
          svg.replace('</svg>', faces.map(f => frosting(f, k, size)).join('') + '</svg>'));
        /* Decoded before it is worn, so the change is never a blank frame. */
        next.decode().then(() => { img.src = next.src; }, () => {});
        if (k >= 1) clearInterval(timer);
      };
      const timer = deep ? 0 : setInterval(lay, 1000);
      lay();
    }).catch(() => {});         /* no frosting, then */
  }

  /* ==========================================================================
     4 · THE OFFICE IS SHUT
     ==========================================================================
     The clock on the "9 to 5" card runs its day as the card is scrolled. Here
     each hour is snowed under as the hand leaves it, so by 5 the working day is
     gone and only the 9 and the 5 are still showing.

     On the 31st the clock does not stop at 5. It runs on to the visitor's own
     time and counts down to midnight on the side of the block.
     ======================================================================== */
  const face = document.querySelector('.lw-dial');
  const under = face && face.querySelector('.lw-dial-hands-shadow');
  if (under) {
    face.classList.add('hs-shut');
    const NS = 'http://www.w3.org/2000/svg';
    const make = (name, attrs, parent) => {
      const e = document.createElementNS(NS, name);
      for (const k in attrs) e.setAttribute(k, attrs[k]);
      parent.append(e);
      return e;
    };
    /* The face is drawn in plan, 200 across, and flattened as a group, so a
       heap is its outline again and again, each a little further up. */
    const heap = document.createElementNS(NS, 'g');
    under.before(heap);
    const DEEP = 13, LAYERS = 6;
    const shade = make('path', { fill: 'rgba(38,36,31,.2)', transform: 'translate(3 7)' }, heap);
    const sides = Array.from({ length: LAYERS }, () => make('path', { fill: '#AFC4DE' }, heap));
    const crown = make('path', { fill: '#F6F9FF' }, heap);
    const FROM = 285;           /* degrees: just clear of the 9 */
    const CLEAR = 15;           /* and this far behind the hand, clear of the 5 */

    function bury(hours) {
      const to = 270 + (hours - 9) * 30 - CLEAR, span = to - FROM;
      heap.style.display = span < 3 ? 'none' : '';
      if (span < 3) return;
      const pt = (deg, r) => [100 + r * Math.sin(deg * Math.PI / 180), 100 - r * Math.cos(deg * Math.PI / 180)];
      const wob = (v, s) => Math.sin(v * .13 + s) * .6 + Math.sin(v * .29 + s * 2) * .4;
      const pts = [];
      /* Out along the 9's side, round the rim, and back in behind the hand. */
      const slack = Math.min(1, span / 40);
      for (let r = 14; r < 92; r += 13) pts.push(pt(FROM + wob(r, 1) * 260 / r * slack * .5, r));
      const N = Math.max(2, Math.round(span / 7));
      for (let i = 0; i <= N; i++) { const a = FROM + span * i / N; pts.push(pt(a, 97 + wob(a, 3) * 4)); }
      for (let r = 88; r > 10; r -= 13) pts.push(pt(to + wob(r, 5) * 260 / r * slack * .5, r));
      /* Through the midpoints, so there is not a corner on it. */
      const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], xy = p => p[0].toFixed(1) + ' ' + p[1].toFixed(1);
      let d = 'M' + xy(mid(pts[pts.length - 1], pts[0]));
      pts.forEach((p, i) => { d += 'Q' + xy(p) + ' ' + xy(mid(p, pts[(i + 1) % pts.length])); });
      d += 'Z';
      const high = DEEP * smooth(clamp01(span / 90));
      shade.setAttribute('d', d);
      sides.forEach((s, i) => { s.setAttribute('d', d); s.setAttribute('transform', `translate(0 ${(-high * i / LAYERS).toFixed(2)})`); });
      crown.setAttribute('d', d);
      crown.setAttribute('transform', `translate(0 ${(-high).toFixed(2)})`);
    }

    /* --- the last night of the year --- */
    const today = new Date();
    /* ?holiday=eve is the 31st on any evening, to look at it before it is. */
    const eve = (today.getMonth() === 11 && today.getDate() === 31) ||
                new URLSearchParams(location.search).get('holiday') === 'eve';
    const day1 = today.getMonth() === 0 && today.getDate() === 1;
    const year = today.getFullYear() + (eve ? 1 : 0);
    const midnight = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1).getTime();
    let board = null, left = null, right = null, shut = false, tick = 0;
    let turn = null;            /* the hands on their way to the real time */
    if (eve || day1) {
      board = make('svg', { class: 'hs-board', viewBox: '0 0 715 509', 'aria-hidden': 'true' }, face.parentElement);
      /* The block's two walls, each its own plane: along the edge, then down. */
      const wall = (m, x) => make('text', { transform: `matrix(${m})`, x, y: 68, 'text-anchor': 'middle' }, board);
      left  = wall('.8648 .5024 0 1 0 228.25', 184);
      right = wall('.8646 -.5037 0 1 318.23 413.14', 229);
      left.textContent = 'Happy'; right.textContent = String(year);
    }
    const hands = { h: [...face.querySelectorAll('.lw-dial-hg')], m: [...face.querySelectorAll('.lw-dial-mg')] };
    const point = hours => {
      const a = (hours % 12) * 30, b = (hours % 1) * 360;
      for (const g of hands.h) g.setAttribute('transform', `rotate(${a.toFixed(2)} 100 100)`);
      for (const g of hands.m) g.setAttribute('transform', `rotate(${b.toFixed(2)} 100 100)`);
    };
    const clock = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600; };

    function count() {
      const ms = midnight - Date.now();
      if (ms <= 0) {
        left.textContent = 'Happy'; right.textContent = String(year);
        clearInterval(tick); tick = 0;
        if (ms > -5000) cheer();
        return;
      }
      const s = Math.ceil(ms / 1000), two = v => String(v).padStart(2, '0');
      left.textContent = `${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
      right.textContent = 'to ' + year;
      if (!turn) point(clock());
    }

    jobs.push(() => {
      if (!turn) return false;
      const k = clamp01((performance.now() - turn.t) / 1600), e = 1 - Math.pow(1 - k, 3);
      point(turn.a + (turn.b - turn.a) * e);
      if (k >= 1) turn = null;
      return !!turn;
    });

    /* Midnight, with somebody watching: the whole block goes up. */
    function cheer() {
      const r = face.getBoundingClientRect();
      if (!r.width || r.bottom < 0 || r.top > innerHeight) return;
      const c = document.createElement('canvas'), d = dprOf();
      c.className = 'hs-cheer';
      c.setAttribute('aria-hidden', 'true');
      c.width = innerWidth * d; c.height = innerHeight * d;
      document.body.append(c);
      const g = c.getContext('2d');
      g.scale(d, d);
      const bits = Array.from({ length: 260 }, () => {
        const a = rnd(-Math.PI * .92, -Math.PI * .08), v = rnd(180, 980);
        return { x: r.left + r.width * rnd(.15, .85), y: r.top + r.height * rnd(.2, .7),
                 vx: Math.cos(a) * v * .7, vy: Math.sin(a) * v, r: rnd(2, 5.5), life: rnd(1.6, 3.4),
                 art: Math.random() < .3 ? EMBER : Math.random() < .3 ? CRYSTAL : SNOW };
      });
      jobs.push(function burst(dt) {
        g.clearRect(0, 0, innerWidth, innerHeight);
        let live = false;
        for (const b of bits) {
          if ((b.life -= dt) <= 0) continue;
          live = true;
          b.vy += 420 * dt; b.vx *= 1 - dt; b.vy *= 1 - dt * .9;
          b.x += b.vx * dt; b.y += b.vy * dt;
          const s = b.r * (b.art === CRYSTAL ? 4 : 2.6);
          g.globalAlpha = clamp01(b.life * 1.4);
          g.drawImage(b.art, b.x - s / 2, b.y - s / 2, s, s);
        }
        if (!live) { c.remove(); jobs.splice(jobs.indexOf(burst), 1); }
        return live;
      });
      wake();
    }

    const onHour = SX.onHour = hours => {
      bury(hours);
      if (!board) return;
      const now = hours >= 16.995;
      if (now === shut) return;
      shut = now;
      board.toggleAttribute('data-on', shut);
      clearInterval(tick); tick = 0; turn = null;
      if (!shut || !eve) return;
      const to = clock();
      turn = { t: performance.now(), a: 17, b: to < 17.2 ? to + 24 : to };
      wake();
      if (Date.now() < midnight) tick = setInterval(count, 250);
      count();
    };
    if (SX.hour) onHour(SX.hour);
  }

  /* ==========================================================================
     5 · THE LAST WORD
     ==========================================================================
     The robot at the end says how rare it is to get there. In season it says
     it in snow: a centimetre for every minute the page has been looked at.
     ======================================================================== */
  const lines = document.querySelectorAll('.lw-bubble, .lw-stack-rare');
  const ending = document.querySelector('.lw-bubble[data-lw-ridden]');
  if (ending) {
    const tone = ending.parentElement.querySelector('.lw-tone');
    const art = tone && tone.querySelector('img');
    if (art) loaded(art, () => {
      tone.append(hat(42.99, -14.71, 50.49, 20).el);
      ending.setAttribute('data-hs-hat', '');
    });
  }
  /* The same figure where the page stands still. */
  const still = reduced && document.querySelector('.lw-stack-end .lw-stack-art');
  if (still) {
    const box = div('hs-stand');
    still.before(box);
    box.append(still, hat(42.99, -14.71, 50.49, 20).el);
  }
  if (lines.length) {
    const tell = () => {
      const cm = Math.max(.1, stay() / 60).toFixed(1);
      const text = `You stayed for ${cm} cm of snow. Only 0.2% do.`;
      for (const l of lines) if (l.textContent !== text) l.textContent = text;
    };
    tell();
    setInterval(tell, 1000);
  }

  wake();
})();
