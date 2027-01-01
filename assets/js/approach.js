/* ============================================================================
   PROTOTYPE. Four stand-ins for the streaks between the monitor and the hero.

   Loaded only when the URL carries ?approach=, so the live page never asks for
   it. ?approach=glow | streaks | pixels | layers | magnet | now. The switch in the corner changes
   between them without a reload.

   Every picture here is a pure function of one number, T, the same way the
   streaks were: scroll back and it runs backwards, stop and it stops.

     T   0 -> 3.03   seconds of the film
         3.03 -> 4.7 the hero's arrival, counted at the film's own rate

   Nothing is drawn over the man or his desk. The glass is pure black in the
   film and nothing else is, so the film is its own mask.
   ========================================================================== */
(() => {
  'use strict';

  const SX = window.SX = window.SX || {};
  const layer = document.getElementById('sx-hero-layer');
  const field = document.getElementById('sx-hero-field');
  const rules = field && field.querySelector('.sx-rules');
  const film  = document.getElementById('v-enter');
  const cta   = document.getElementById('cta');
  const sEnter = document.getElementById('s-enter');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!layer || !field || !film || typeof SX.hero !== 'function') return;

  let mode = 'now';
  const FILM = 3.0333, TAIL = 150 / 90;
  const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const seg = (v, a, b) => clamp01((v - a) / (b - a));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = t => t * t * (3 - 2 * t);
  const outCubic = t => 1 - Math.pow(1 - t, 3);
  const TAU = Math.PI * 2;
  function seeded(seed) {
    return () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  }

  /* --- the glass, frame by frame -------------------------------------------
     Corners in the film's 1920x1080, read off the render: black region, four
     line fits. Past frame 66 the top is out of shot and past 75 the sides are,
     so those carry on along the same curve. */
  const GLASS = [
    /* f    TL           TR           BR           BL      */
    [ 0,  469,  219,  1423,  203,  1413,  607,   501,  617],
    [18,  465,  215,  1427,  201,  1416,  607,   498,  617],
    [30,  450,  202,  1439,  187,  1427,  605,   484,  615],
    [36,  435,  190,  1450,  173,  1440,  604,   470,  613],
    [42,  412,  172,  1468,  155,  1458,  601,   450,  612],
    [48,  379,  146,  1496,  128,  1481,  601,   422,  610],
    [54,  330,  112,  1534,   93,  1519,  602,   380,  611],
    [60,  258,   66,  1594,   43,  1570,  606,   318,  616],
    [63,  208,   35,  1636,   11,  1606,  611,   277,  620],
    [66,  148,    0,  1688,  -25,  1650,  621,   223,  627],
    [69,   75,  -45,  1750,  -72,  1708,  630,   156,  635],
    [72,  -20, -105,  1835, -135,  1784,  649,    68,  652],
    [75, -150, -190,  1950, -220,  1886,  675,   -60,  682],
    [78, -330, -310,  2110, -340,  2030,  742,  -220,  727],
    [81, -600, -480,  2350, -520,  2250,  814,  -480,  816],
    [84,-1000, -750,  2700, -800,  2600, 1012,  -900,  960],
    [87,-1900,-1400,  3500,-1500,  3400, 1400, -1800, 1300]
  ];
  function glassAt(T) {
    const f = T * 30;
    let i = 0;
    while (i < GLASS.length - 2 && GLASS[i + 1][0] < f) i++;
    const a = GLASS[i], b = GLASS[i + 1], t = clamp01((f - a[0]) / (b[0] - a[0]));
    const q = [];
    for (let k = 1; k < 9; k++) q.push(lerp(a[k], b[k], t));
    return q;
  }
  /* How far the camera is from the glass, in screen-widths: 1 is the glass
     exactly filling the frame. */
  const distAt = T => { const q = glassAt(Math.min(T, 2.8)); return 1920 / (q[2] - q[0]); };

  /* --- the frame ----------------------------------------------------------- */
  let W = 0, H = 0, dpr = 1, cs = 1, ox = 0, oy = 0;      /* cover scale + offset */
  function size() {
    W = layer.clientWidth; H = layer.clientHeight;
    dpr = Math.min(devicePixelRatio || 1, 2);
    cs = Math.max(W / 1920, H / 1080);
    ox = (W - 1920 * cs) / 2; oy = (H - 1080 * cs) / 2;
    for (const c of [gl2d, glcv]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    measured = null; filings = null;
  }
  /* The point the camera is heading for: the middle of the glass while there is
     a glass, the page's own vanishing point once there is not. */
  function aim(T) {
    const q = glassAt(T), t = smooth(seg(T, 2.2, 2.9));
    const gx = (q[0] + q[2] + q[4] + q[6]) / 4 * cs + ox, gy = (q[1] + q[3] + q[5] + q[7]) / 4 * cs + oy;
    return [lerp(gx, W / 2, t), lerp(gy, H * .46, t)];
  }

  function canvas() {
    const c = document.createElement('canvas');
    c.setAttribute('aria-hidden', 'true');
    c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:none';
    field.after(c);
    return c;
  }
  const gl2d = canvas(), glcv = canvas();
  const ctx = gl2d.getContext('2d');

  /* --- the mask, for the two that draw lines -------------------------------- */
  const mw = 480, mh = 270;
  const mcv = document.createElement('canvas'); mcv.width = mw; mcv.height = mh;
  const mctx = mcv.getContext('2d', { willReadFrequently: true });
  function clipToGlass(T) {
    if (!inRoom(T)) return;
    const q = glassAt(shown);
    ctx.beginPath();
    for (let i = 0; i < 8; i += 2) ctx.lineTo(q[i] * cs + ox, q[i + 1] * cs + oy);
    ctx.closePath(); ctx.clip();
  }
  /* The frame that is actually on screen, and when it is from. While the page
     scrubs, the picture runs a frame or two behind the scroll and cannot be read
     in between, so it is read the moment it is shown, and everything that has to
     line up with the monitor goes by ITS time and not by the scroll's. */
  let shown = -1;
  function grab(t) {
    if (mode === 'now' || reduced || t < .8 || t > 2.95) return;
    mctx.clearRect(0, 0, mw, mh);
    mctx.drawImage(film, 0, 0, mw, mh);
    const im = mctx.getImageData(0, 0, mw, mh), d = im.data;
    if (d[3] !== 255) return;                         /* nothing came: keep the last one */
    for (let i = 0; i < d.length; i += 4) {
      const m = Math.max(d[i], d[i + 1], d[i + 2]);
      d[i + 3] = m <= 4 ? 0 : m >= 14 ? 255 : (m - 4) * 25.5;
    }
    cut.getContext('2d').putImageData(im, 0, 0);
    if ((mode === 'pixels' || mode === 'streaks' || mode === 'glow') && startGL()) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, film); }
    shown = t;
    paint();
  }
  const cut = document.createElement('canvas'); cut.width = mw; cut.height = mh;
  if (film.requestVideoFrameCallback) {
    film.requestVideoFrameCallback(function each(now, f) { film.requestVideoFrameCallback(each); grab(f.mediaTime); });
  } else film.addEventListener('seeked', () => grab(film.currentTime));
  /* the desk is still in shot, by the scroll or by a picture that is a frame behind it */
  const inRoom = T => T < 2.87 || (T < 3.06 && shown > T - .25 && shown < 2.84);
  const ready = T => !inRoom(T) || Math.abs(shown - T) < .6;
  const onScreen = T => inRoom(T) ? shown : T;

  function cutOutRoom(T) {
    if (!inRoom(T)) return;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.drawImage(cut, ox, oy, 1920 * cs, 1080 * cs);
    ctx.globalCompositeOperation = 'source-over';
  }

  /* --- where everything on the landed page is ------------------------------- */
  let measured = null, lastK = 0;
  function measure() {
    if (measured) return measured;
    heroWas(.998);
    const o = layer.getBoundingClientRect();
    const rect = el => { const r = el.getBoundingClientRect(); return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height }; };
    const fixed = el => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
    const q = s => layer.querySelector(s), all = s => [...layer.querySelectorAll(s)];
    const word = el => {
      const c = getComputedStyle(el), r = rect(el);
      return { ...r, text: el.textContent, font: `${c.fontStyle} ${c.fontWeight} ${c.fontSize} ${c.fontFamily}`, ls: c.letterSpacing };
    };
    const one = '.sx-copy[data-copy="0"] ';
    measured = {
      nav: fixed(document.getElementById('sx-nav')), cv: fixed(document.getElementById('sx-resume')),
      bot: rect(q('.sx-mascot')), u: rect(q('.sx-ushape')), chip: rect(q('.sx-side-block')),
      face: rect(q('.sx-face')), sub: rect(q('.sx-hero-sub')), stamp: rect(q('.sx-stamp')),
      w1: all(one + '.sx-w1').map(word), w2: all(one + '.sx-w2').map(word),
      w3: all(one + '.sx-w3').map(word), em: all(one + '.sx-em i').map(word)
    };
    heroWas(lastK);
    return measured;
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { measured = null; filings = null; });

  /* ==========================================================================
     1 · PIXELS
     Up to the glass and through it. The screen wakes, and what it is showing is
     the page you are about to land on, too close to read. The lattice is locked
     to the monitor, so it grows exactly as fast as the monitor does; then the
     bars open out and go past, and the lines still standing behind them are the
     page's own grid, which settles on the pixels it is drawn at.
     ========================================================================== */
  const FRAG = `
  precision highp float;
  uniform vec2 uRes, uC, uOff; uniform float uDpr, uCs, uT, uP, uN, uS2, uCell, uSettle, uGrid, uBars, uWake, uRoom, uOwn;
  uniform vec2 uQ[4]; uniform sampler2D uFilm;

  float h1(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float blob(vec2 p, vec2 c, vec2 r){ vec2 d = (p - c) / r; return exp(-dot(d, d)); }
  /* The landing page, very out of focus. Coordinates run -0.5..0.5 across the glass. */
  vec3 page(vec2 p){
    vec3 c = vec3(.10,.10,.115);
    c += vec3(.34,.33,.32) * blob(p, vec2(0.,-.20), vec2(.34,.10));
    c += vec3(.16,.66,.20) * blob(p, vec2(-.46,.10), vec2(.10,.12));
    c += vec3(.16,.66,.20) * blob(p, vec2(.46,-.10), vec2(.09,.10));
    c += vec3(.92,.40,.14) * blob(p, vec2(-.38,.0), vec2(.05,.05));
    c += vec3(.95,.22,.16) * blob(p, vec2(.10,-.045), vec2(.06,.045));
    c += vec3(.80,.78,.74) * blob(p, vec2(-.03,.0), vec2(.20,.055));
    c += vec3(.95,.52,.30) * blob(p, vec2(.15,.045), vec2(.10,.03));
    return c;
  }
  /* The three primaries, pulled to the page's own vermilion, green and blue.
     They still add up to a neutral. */
  const vec3 PR = vec3(.95,.34,.17), PG = vec3(.27,.86,.30), PB = vec3(.24,.42,1.);

  float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }

  void main(){
    vec2 px = vec2(gl_FragCoord.x, uRes.y * uDpr - gl_FragCoord.y) / uDpr;
    vec2 d = (px - uOff) / uCs;                       /* the film's own pixels */
    vec3 col = vec3(0.); float solid = 0.;

    /* outside the glass, in film pixels; negative is inside */
    float e = -1e5;
    for (int i = 0; i < 4; i++) {
      vec2 a = uQ[i], b = i == 0 ? uQ[1] : i == 1 ? uQ[2] : i == 2 ? uQ[3] : uQ[0];
      vec2 n = normalize(vec2(b.y - a.y, a.x - b.x));
      e = max(e, dot(d - a, n));
    }
    vec3 f = vec3(0.); float key = 1.;
    if (uRoom > .5) {
      f = texture2D(uFilm, d / vec2(1920., 1080.)).rgb;
      key = 1. - smoothstep(4. / 255., 13. / 255., max(f.r, max(f.g, f.b)));
    }
    float glass = key * (1. - smoothstep(-1.5, .5, e));

    if (uBars > .001) {
      vec2 q = (px - uC) / uP, id = floor(q), c = q - id - .5;
      vec2 at = (id + .5) / uN;
      float h = h1(id + 7.);
      float h2 = h1(id.yx + 31.);
      vec2 vg = (px - uC) / uRes;
      vec3 p = page(at) * (.30 + .95 * h * h2 + .25 * h) * (1. - .62 * smoothstep(.1, .62, length(vg)) * step(.5, 1. - uRoom));
      /* wakes outward from the middle, a little ragged, with a bright edge */
      float r = length(at * vec2(1., 1.25)) + h * .07;
      float on = smoothstep(0., .05, uWake - r);
      float edge = on * (1. - smoothstep(0., .16, uWake - r));
      p = p * on + edge * vec3(.5,.5,.48);

      float big = smoothstep(70., 420., uP);          /* a light, then an outline of one */
      float aa = .6 / uDpr + uP * .010 * big;
      for (int k = 0; k < 3; k++) {
        float fk = float(k);
        vec2 l = c - vec2((fk - 1.) * .305, 0.);
        float s = box(l, vec2(.108, .41), .075) * uP;
        float fill = 1. - smoothstep(-aa, aa, s);
        float rim  = exp(-abs(s) / (1.1 + uP * .012));
        float halo = exp(-max(s, 0.) / (uP * .10)) * .22;
        float v = k == 0 ? p.r : k == 1 ? p.g : p.b;
        vec3 ink = mix(k == 0 ? PR : k == 1 ? PG : PB, page(at) * .62, .30);
        float lum = mix(fill * 1.05 + halo * (1. - fill), rim * .95 + fill * .10 + halo * .35, big);
        col += ink * v * lum;
        solid = max(solid, fill * (1. - big));
      }
      col *= uBars * (uRoom > .5 ? glass : 1.);
      /* and the room catches it, by as much as each surface is lit already */
      if (uRoom > .5) {
        float spill = exp(-max(e, 0.) / 230.) * (1. - key) * smoothstep(0., .5, uWake);
        col += f * vec3(1.,.93,.86) * spill * .85 * uBars;
      }
    }

    if (uGrid > .001) {
      vec2 g = (px - uC) / uS2 + uC;                  /* where this is on the landed page */
      g.y = uRes.y - g.y;                             /* its rows are counted from the foot */
      vec2 m = abs(mod(g - .5 + uCell * .5, uCell) - uCell * .5) * uS2;
      vec2 ln = clamp(.5 + (.5 - m) * uDpr, 0., 1.);
      vec2 soft = exp(-m / 3.5) * .35 * (1. - uSettle);
      float y = px.y / uRes.y, x = px.x / uRes.x;
      float rows = mix(1., 1. - smoothstep(.32, .55, y), uSettle);
      float gut = clamp(x / .09, 0., 1.) * clamp((1. - x) / .09, 0., 1.);
      float foot = 1. - clamp((y - .66) / (.34 * .78), 0., 1.);
      float a = max(ln.x + soft.x, (ln.y + soft.y) * rows) * mix(1., gut * foot, uSettle);
      vec3 hot = page((px - uC) / uRes.x * .5) * 1.1 + .08;
      col += mix(hot * .34, vec3(.957,.945,.925) * .088, uSettle) * a * uGrid * (1. - solid);
    }
    /* While the room is in shot it is drawn here too, from the same frame as the
       mask, so a picture that lands late cannot leave a second outline of him.
       After that it is light only: it adds, it never covers. */
    gl_FragColor = vec4(col + f * uOwn, uOwn);
  }`;

  let gl = null, U = null, tex = null, quad = null, pix = null;
  function startGL() {
    if (gl) return true;
    gl = glcv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) return false;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(p); pix = p;
    gl.bindBuffer(gl.ARRAY_BUFFER, quad = gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    U = n => gl.getUniformLocation(p, n);
    tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    return true;
  }

  const PX_ACROSS = 110;        /* pixels across the monitor: chunky, so they read as pixels */
  const PX_RATE = 4.3;          /* how fast they open once the glass has filled the frame */
  function paintPixels(T) {
    if (!startGL()) return;
    gl.viewport(0, 0, glcv.width, glcv.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const wake = seg(T, .95, 1.9) * .95;
    const settle = smooth(seg(T, 3.45, 4.1));
    const handed = seg(T, 4.1, 4.3);
    rules.style.opacity = (.55 * handed).toFixed(3);
    if (wake <= 0 || handed >= 1 || !ready(T)) return;

    const base = 1920 * cs / PX_ACROSS;               /* pitch when the glass fills the frame */
    const P = base / (T < 2.8 ? distAt(Math.min(onScreen(T), 2.8)) : distAt(2.8) * Math.exp(-PX_RATE * (T - 2.8)));
    const bars = 1 - smooth(seg(P, 380, 2600));
    const s2 = Math.exp(Math.log(.1) * (1 - outCubic(seg(T, 2.95, 4.1))));
    const grid = smooth(seg(s2, .13, .42)) * (1 - handed);
    const [cx, cy] = aim(onScreen(T)), q = glassAt(onScreen(T)), room = inRoom(T);
    gl.useProgram(pix); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    const a = gl.getAttribLocation(pix, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    gl.uniform2f(U('uRes'), W, H); gl.uniform1f(U('uDpr'), dpr);
    gl.uniform2f(U('uC'), cx, cy); gl.uniform2f(U('uOff'), ox, oy); gl.uniform1f(U('uCs'), cs);
    gl.uniform1f(U('uP'), P); gl.uniform1f(U('uN'), PX_ACROSS);
    gl.uniform1f(U('uBars'), bars); gl.uniform1f(U('uWake'), wake);
    gl.uniform1f(U('uRoom'), room ? 1 : 0); gl.uniform1f(U('uOwn'), room ? seg(T, 1.1, 1.4) : 0);
    gl.uniform1f(U('uS2'), s2); gl.uniform1f(U('uSettle'), settle); gl.uniform1f(U('uGrid'), grid);
    gl.uniform1f(U('uCell'), parseFloat(getComputedStyle(rules).getPropertyValue('--sx-grid')) || 40);
    gl.uniform2fv(U('uQ'), q);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /* ==========================================================================
     2 · LAYERS
     The page, taken apart along Z. Two earlier goes at it hang inside the monitor
     one behind the other and you fly through them; the third does not go past. Its pieces stop where they belong and the real ones come up in
     their outlines.
     ========================================================================== */
  const BLUE = '104,136,255', CREAM = '244,241,236', HOT = '224,84,42';

  function camera(T) {
    if (T < 2.8) return distAt(Math.min(onScreen(T), 2.8));
    /* One curve from the film's own speed at the glass to a standstill. */
    const t = clamp01((T - 2.8) / 1.35), p0 = .519, p1 = -3, m0 = -1.41 * 1.35;
    return p0 * (2*t*t*t - 3*t*t + 1) + m0 * (t*t*t - 2*t*t + t) + p1 * (-2*t*t*t + 3*t*t);
  }
  function rr(x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); else ctx.rect(x, y, w, h);
  }
  /* A word as its own outline, in the page's own face. */
  function wordLine(w, S, vx, vy, width) {
    ctx.save();
    ctx.translate(vx + (w.x + w.w / 2 - vx) * S, vy + (w.y + w.h / 2 - vy) * S);
    ctx.scale(S, S);
    ctx.font = w.font;
    if ('letterSpacing' in ctx) ctx.letterSpacing = w.ls === 'normal' ? '0px' : w.ls;
    const m = ctx.measureText(w.text);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.lineWidth = width / S; ctx.lineJoin = 'round';
    ctx.strokeText(w.text, -w.w / 2, (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2);
    ctx.restore();
  }

  function paintLayers(T) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const wake = smooth(seg(T, 1.05, 1.8));
    if (wake <= 0 || T > 4.68 || !ready(T)) return;
    const m = measure(), D = camera(T), [vx, vy] = aim(onScreen(T));
    ctx.save();
    clipToGlass(T);

    /* Two goes at it before the one that stays, and they are different goes: a picture
       beside the words, then pictures over them. Parts are in fractions of the page. */
    const TRY = {
      v1: { ink: BLUE,  nav: [.07, .045, .30, .05], pics: [[.56, .22, .36, .56]], type: [[.07, .30, .36, .09], [.07, .42, .42, .09]], sub: [.07, .58, .30, 0] },
      v2: { ink: CREAM, nav: [.30, .045, .40, .05], pics: [[.18, .15, .30, .32], [.52, .15, .30, .32]], type: [[.25, .54, .50, .085]], sub: [.32, .68, .36, 1] }
    };
    const sheet = (z, name) => {
      const dz = D + z; if (dz < .16) return;
      const t = TRY[name], ink = t.ink, S = 1 / dz, past = smooth(seg(S, 1.05, 3.2));
      const a = wake * (1 - past) * (.26 + .74 * smooth(seg(S, .22, .66)));
      if (a <= .004) return;
      const X = x => vx + (x - vx) * S, Y = y => vy + (y - vy) * S;
      const lw = Math.min(.7 + S * .7, 2.4);
      const st = k => { ctx.strokeStyle = `rgba(${ink},${(a * k).toFixed(3)})`; ctx.lineWidth = lw; };
      const fl = k => { ctx.fillStyle = `rgba(${ink},${(a * k).toFixed(3)})`; };
      const crossed = (x, y, w, h) => {               /* picture goes here */
        st(.8); rr(X(x), Y(y), w * S, h * S, 4 * S); ctx.stroke();
        st(.35); ctx.beginPath(); ctx.moveTo(X(x), Y(y)); ctx.lineTo(X(x + w), Y(y + h));
        ctx.moveTo(X(x + w), Y(y)); ctx.lineTo(X(x), Y(y + h)); ctx.stroke();
      };
      const pill = (x, y, w, h) => { st(.8); rr(X(x), Y(y), w * S, h * S, 99 * S); ctx.stroke(); };
      /* Smoked glass, so a near one quiets whatever is behind it. */
      ctx.fillStyle = `rgba(8,9,13,${(wake * (1 - past) * .72).toFixed(3)})`;
      ctx.fillRect(X(0), Y(0), W * S, H * S);
      fl(.03); ctx.fillRect(X(0), Y(0), W * S, H * S);
      st(.8); ctx.strokeRect(X(0), Y(0), W * S, H * S);
      fl(.95); ctx.font = `500 ${(17 * S).toFixed(2)}px Satoshi, sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
      ctx.fillText(name, X(0) + 2 * S, Y(0) - 9 * S);

      {
        const f = b => [b[0] * W, b[1] * H, b[2] * W, b[3] * H];
        pill(...f(t.nav)); for (const b of t.pics) crossed(...f(b));
        for (const b of t.type) { const [x, y, w, h] = f(b); fl(.22); rr(X(x), Y(y), w * S, h * S, 6 * S); ctx.fill(); }   /* type goes here */
        const [x, y, w] = f(t.sub); bars(x, y, w, 72, t.sub[3]);
      }
      function bars(x, y, w, h, centred) {
        fl(.34);
        for (let i = 0; i < 3; i++) { const wd = w * [1, .92, .5][i]; ctx.fillRect(X(x + (centred ? (w - wd) / 2 : 0)), Y(y + h / 3 * (i + .35)), wd * S, h * .09 * S); }
      }
    };
    /* The one that stays. Each piece is at its own distance, and gets here just
       as the real one starts to show. */
    const at = s => FILM + TAIL * (REMAP.layers + s * (1 - REMAP.layers)) + .05;
    let hot = HOT;
    const land = (s, draw) => {
      const left = at(s) - T, S = 1 / (1 + 4.4 * Math.pow(Math.max(left, 0) / 1.5, 1.75));
      const gone = smooth(seg(-left, .14, .5));
      const a = (.12 * wake + .88 * smooth(seg(T, 2.72, 3.2))) * (1 - gone);
      if (a <= .004) return;
      const near = smooth(seg(S, .62, .98));          /* a drawing on the way in, picked up as it lands */
      hot = [244, 241, 236].map((v, i) => Math.round(lerp(v, [224, 84, 42][i], near))).join(',');
      ctx.strokeStyle = `rgba(${hot},${a.toFixed(3)})`;
      ctx.lineWidth = lerp(1, 1.6, S);
      draw(S, a, clamp01(-left / .14));
    };
    const shape = (b, r) => (S, a, hit) => {
      const x = vx + (b.x - vx) * S, y = vy + (b.y - vy) * S, w = b.w * S, h = b.h * S;
      rr(x, y, w, h, r * S); ctx.stroke();
      ctx.fillStyle = `rgba(${hot},${(a * (.05 + .10 * left1(hit))).toFixed(3)})`; ctx.fill();
      const c = 5 + 7 * Math.sin(hit * Math.PI), o = 6;   /* corners take hold */
      if (hit > 0) { ctx.beginPath();
        for (const [cx, cy, sx, sy] of [[x - o, y - o, 1, 1], [x + w + o, y - o, -1, 1], [x + w + o, y + h + o, -1, -1], [x - o, y + h + o, 1, -1]]) {
          ctx.moveTo(cx + sx * c, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + sy * c);
        } ctx.stroke(); }
    };
    const left1 = h => h > 0 ? 1 - h : 0;
    land(.24, shape(m.nav, 99)); land(.25, shape(m.cv, 99));
    land(.28, shape(m.bot, 4)); land(.32, shape(m.u, 4)); land(.38, shape(m.chip, 4));
    const type = ws => S => { for (const w of ws) wordLine(w, S, vx, vy, lerp(1, 1.5, S)); };
    land(.30, type(m.w1)); land(.42, shape(m.face, m.face.w / 2)); land(.46, type(m.w2)); land(.52, type(m.w3));
    m.em.forEach((w, i) => land(.60 + i * .018, type([w])));
    const rows = [1, .92, .5].map((f, i) => ({ x: m.sub.x + m.sub.w * (1 - f) / 2, y: m.sub.y + m.sub.h / 3 * (i + .22), w: m.sub.w * f, h: m.sub.h * .18 }));
    land(.72, (S, a) => { for (const b of rows) { rr(vx + (b.x - vx) * S, vy + (b.y - vy) * S, b.w * S, b.h * S, 3 * S); ctx.stroke(); } });
    land(.84, shape(m.stamp, 99));

    /* far to near, so the near panes are in front */
    sheet(1.62, 'v2'); sheet(.38, 'v1');
    ctx.restore();
    cutOutRoom(T);
  }

  /* ==========================================================================
     3 · MAGNET
     The streaks, with a reason. They come in as they always did, slow, and then
     every one of them swings round like a compass needle: there is a magnet in
     here, and its field is drawn across the whole screen before it is. Then it
     pulls. Each goes in along its own field line, and the headline's magnet is
     what they land on.
     ========================================================================== */
  let filings = null;
  function setFilings() {
    if (filings) return filings;
    const f = measure().face, rnd = seeded(20270101);
    const A = [f.x + f.w * .655, f.y + f.h * .405], B = [f.x + f.w * .405, f.y + f.h * .635];   /* the two white ends */
    const mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
    const fieldAt = (x, y) => {
      let fx = 0, fy = 0;
      for (const [p, s] of [[A, 1], [B, -1]]) {
        const dx = x - p[0], dy = y - p[1], r = Math.max(Math.hypot(dx, dy), 4), k = s / (r * r * r);
        fx += dx * k; fy += dy * k;
      }
      const n = Math.hypot(fx, fy) || 1;
      return [fx / n, fy / n];
    };
    const list = [], cell = Math.max(38, Math.sqrt(W * H / 500)), padX = W * .24, padY = H * .2;
    /* wider than the page: from the desk, the screen has to be full of them */
    for (let y = -padY; y < H + padY; y += cell) for (let x = -padX; x < W + padX; x += cell) {
      const hx = x + rnd() * cell, hy = y + rnd() * cell, c = rnd();
      const r = Math.hypot(hx - mid[0], hy - mid[1]);
      const toA = Math.hypot(hx - A[0], hy - A[1]) < Math.hypot(hx - B[0], hy - B[1]);
      const o = { x: hx, y: hy, r, z: .6 + rnd() * 1.1, s: .55 + rnd() * .9, p: rnd() * TAU, q: rnd(),
                  ink: c < .60 ? '253,248,207' : c < .91 ? '224,84,42' : c < .94 ? '56,120,255' : c < .97 ? '255,196,20' : '255,78,160' };
      if (r < f.w * .55) continue;
      /* its line in, walked once */
      const path = [hx, hy], dir = toA ? -1 : 1, end = toA ? A : B;
      let px = hx, py = hy, len = 0; const cum = [0];
      for (let i = 0; i < 120; i++) {
        const left = Math.hypot(px - end[0], py - end[1]);
        if (left < f.w * .07) break;
        const [gx, gy] = fieldAt(px, py), st = Math.min(Math.max(left * .07, 3), 30);
        /* leans to the pole as well, so the widest loops still get home */
        const lean = .28, ex = (end[0] - px) / left, ey = (end[1] - py) / left;
        let vx = gx * dir * (1 - lean) + ex * lean, vy = gy * dir * (1 - lean) + ey * lean;
        const n = Math.hypot(vx, vy) || 1; px += vx / n * st; py += vy / n * st;
        path.push(px, py); len += st; cum.push(len);
      }
      const [gx, gy] = fieldAt(hx, hy);
      o.a = Math.atan2(gy, gx); o.path = path; o.cum = cum; o.len = len;
      list.push(o);
    }
    const far = Math.max(...list.map(o => o.r));
    for (const o of list) { o.t0 = 3.16 + .36 * Math.pow(o.r / far, .8) + o.q * .06; o.t1 = o.t0 + .40 + o.q * .07; }

    /* and the three cursors on its face, which were filings too */
    const un = f.w / 512;
    const arrows = [
      { c: '#2f7bff', hx: W * .84, hy: H * .30, x: f.x + 381 * un, y: f.y + 219 * un, t: 3.40 },
      { c: '#ffc21a', hx: W * .22, hy: H * .74, x: f.x + 262 * un, y: f.y + 324 * un, t: 3.46 },
      { c: '#ff4fa3', hx: W * .74, hy: H * .80, x: f.x + 379 * un, y: f.y + 344 * un, t: 3.52 }
    ].map(a => ({ ...a, hx: W < 600 ? lerp(W * .5, a.hx, 1.15) : a.hx, un, aim: Math.atan2(mid[1] - a.hy, mid[0] - a.hx) }));
    return (filings = { list, arrows, mid });
  }
  function along(o, s) {                              /* a point on its line, by distance */
    const c = o.cum; let lo = 0, hi = c.length - 1;
    if (s <= 0) return [o.path[0], o.path[1]];
    if (s >= o.len) return [o.path[2 * hi], o.path[2 * hi + 1]];
    while (hi - lo > 1) { const k = (lo + hi) >> 1; if (c[k] <= s) lo = k; else hi = k; }
    const t = (s - c[lo]) / (c[hi] - c[lo] || 1);
    return [lerp(o.path[2 * lo], o.path[2 * hi], t), lerp(o.path[2 * lo + 1], o.path[2 * hi + 1], t)];
  }
  const needle = x => x <= 0 ? 0 : 1 - Math.exp(-5.2 * x) * Math.cos(11 * x);   /* a compass finding north */
  const CURSOR = new Path2D('M0 0 L86 30 L56 46 L88 74 L76 88 L46 60 L26 86 Z');

  function paintMagnet(T) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const wake = smooth(seg(T, 1.05, 1.9));
    if (wake <= 0 || T > 4.62 || !ready(T)) return;
    const g0 = onScreen(T), { list, arrows } = setFilings(), [vx, vy] = aim(g0), [wx, wy] = aim(g0 - .05);
    ctx.save(); clipToGlass(T);
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    const spread = (o, t) => 1 / (1 + 2.5 * o.z * Math.pow(1 - seg(t, 1.1, 3.2), 1.7));
    const done = 1 - smooth(seg(T, 4.0, 4.3));
    for (const o of list) {
      const E = spread(o, T), near = smooth(seg(E, .2, .8));
      const L = (7 + 8 * o.s) * lerp(.35, 1, near), lw = lerp(.7, 1.1 + o.s * .75, near);
      let a = wake * (.42 + .58 * o.q) * lerp(.55, 1, near) * done;
      ctx.beginPath();
      if (T <= o.t0) {
        const x = vx + (o.x - vx) * E, y = vy + (o.y - vy) * E, e0 = spread(o, T - .05);
        const dx = x - (wx + (o.x - wx) * e0), dy = y - (wy + (o.y - wy) * e0), v = Math.hypot(dx, dy);
        const from = Math.atan2(o.y - vy, o.x - vx);
        let turn = o.a - from; turn -= Math.PI * Math.round(turn / Math.PI);      /* a needle has no front */
        const w = needle((T - 2.42 - o.q * .22) / .95);
        const shake = smooth(seg(T, o.t0 - .22, o.t0)) * .16 * Math.sin(T * 95 + o.p);
        const g = from + turn * w + shake, half = (L + Math.min(v * .9, 46) * (1 - clamp01(w))) / 2;
        ctx.moveTo(x - Math.cos(g) * half, y - Math.sin(g) * half);
        ctx.lineTo(x + Math.cos(g) * half, y + Math.sin(g) * half);
      } else {
        const go = t => o.len * Math.pow(seg(t, o.t0, o.t1), 2.5);
        const s1 = go(T) + L / 2, s0 = Math.min(go(T - .05) - L / 2, o.len - L * .8);
        /* hundreds of lights on one point burn it white: each gives its own up as it gets there */
        a *= 1 - .86 * smooth(seg(s1 / o.len, .35, 1));
        for (let i = 0; i <= 6; i++) { const [x, y] = along(o, lerp(s0, s1, i / 6)); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      }
      ctx.strokeStyle = `rgba(${o.ink},${(a * .15).toFixed(3)})`; ctx.lineWidth = lw * 5; ctx.stroke();
      ctx.strokeStyle = `rgba(${o.ink},${a.toFixed(3)})`; ctx.lineWidth = lw; ctx.stroke();
    }

    ctx.globalCompositeOperation = 'source-over';
    for (const c of arrows) {
      const E = spread({ z: 1 }, T), u = Math.pow(seg(T, c.t, c.t + .55), 2.2);
      const bx = lerp(c.hx, c.x, .5) + (c.y - c.hy) * .28, by = lerp(c.hy, c.y, .5) - (c.x - c.hx) * .28;
      const hx = vx + (c.hx - vx) * E, hy = vy + (c.hy - vy) * E;
      const x = (1-u)*(1-u)*hx + 2*u*(1-u)*bx + u*u*c.x, y = (1-u)*(1-u)*hy + 2*u*(1-u)*by + u*u*c.y;
      /* drawn pointing up and left; turned so that it points at the magnet */
      let g = c.aim + Math.PI * .75; g -= TAU * Math.round(g / TAU);
      const w = needle((T - 2.5) / .9);
      ctx.save(); ctx.translate(x, y); ctx.rotate(lerp(g * w, 0, smooth(u)));
      const k = c.un * lerp(.2, 1, smooth(seg(E, .2, .9))); ctx.scale(k, k);
      ctx.globalAlpha = wake * smooth(seg(E, .25, .6)) * (1 - seg(T, 4.16, 4.3));
      ctx.lineJoin = 'round'; ctx.strokeStyle = '#f6f1ea'; ctx.lineWidth = 22; ctx.stroke(CURSOR);
      ctx.fillStyle = c.c; ctx.fill(CURSOR);
      ctx.restore();
    }
    ctx.restore();
    cutOutRoom(T);
  }

  /* ==========================================================================
     4 · STREAKS
     The same lines as today, lit properly. Points of light hang in the monitor;
     the camera gets going and each one is drawn out by exactly as far as it moved
     while the shutter was open, so how long they are IS how fast you are going,
     and a stopped one is a point again. White light comes apart at the tail into
     the three colours the screen makes it from. And they arrive somewhere: the
     last of them come to rest on crossings of the page's own grid, and the light
     runs off along its lines.
     ========================================================================== */
  const SHUTTER = .125, FAR = 6.2;
  /* Speed first, place second: one table, added up once. */
  const PACE = (() => {
    const n = 960, dt = 4.8 / n, z = new Float32Array(n + 1), v = new Float32Array(n + 1);
    for (let i = 0; i <= n; i++) {
      const t = i * dt, film = t < 2.75 ? Math.max(0, (distAt(t - .05) - distAt(t + .05)) / .1) : 1.35;
      const rush = 6.6 * Math.pow(seg(t, 1.3, 2.95), 1.9);
      const brake = Math.pow(1 - seg(t, 3.10, 3.98), 2.7);
      v[i] = (film + rush) * brake; if (i) z[i] = z[i - 1] + (v[i] + v[i - 1]) / 2 * dt;
    }
    const read = a => t => { const x = clamp01(t / 4.8) * n, i = Math.min(n - 1, x | 0); return lerp(a[i], a[i + 1], x - i); };
    return { z: read(z), v: read(v), end: z[n], top: Math.max(...v) };
  })();

  const LINE_V = `
  precision highp float;
  attribute vec4 aP, aM;                 /* x, y, depth, seed | side, end, kind, hue */
  uniform vec2 uRes, uC; uniform float uF, uZ, uZ0, uT, uAmp, uRest, uLand, uFine, uMin;
  varying vec4 vL; varying vec3 vInk, vSplit; varying float vA, vRow;
  float seg(float v, float a, float b){ return clamp((v - a) / (b - a), 0., 1.); }
  float h(float n){ return fract(sin(n * 91.345) * 47453.5453); }
  void main(){
    float s = aP.w, kind = aM.z, hue = aM.w, a, r, b = h(s + 3.);
    vec2 p0, p1; vRow = 0.;
    vec3 cream = vec3(1.,.965,.87), hot = vec3(.98,.36,.17), blue = vec3(.34,.52,1.);
    vInk = hue < .68 ? cream : hue < .90 ? mix(hot, cream, .12) : mix(blue, cream, .15);
    float way = h(s + 9.); vSplit = (way < .66 ? vec3(0., .5, 1.) : vec3(1., .5, 0.)) * mix(.05, .27, h(s + 5.));
    if (kind > 1.5) {                    /* light running off along a grid line */
      vec2 ax = hue < .5 ? vec2(1., 0.) : vec2(0., 1.);
      float t = uT - s, go = 1. - pow(1. - seg(t, 0., .40), 3.), come = pow(seg(t, .04, .52), 1.7);
      p1 = aP.xy + ax * aP.z * go; p0 = aP.xy + ax * aP.z * come;
      r = .62; a = .85 * step(0., t) * (1. - seg(t, .24, .54)); vInk = mix(hot, cream, .55); vSplit = vec3(0., .1, .2);
      vRow = hue < .5 ? 1. : 0.;
    } else {
      float d1 = aP.z - uZ, d0 = aP.z - mix(uZ, uZ0, mix(.6, 1.45, h(s + 1.)));
      float in_ = 1. - smoothstep(FAR * .5, FAR, d1), past = smoothstep(.05, .24, d0);
      float n1 = max(d1, .045), n0 = max(d0, .05);
      p1 = uC + aP.xy * uF / n1; p0 = uC + aP.xy * uF / n0;
      r = clamp((.45 + 1.05 * b * b) * uF * .00112 / n1, .42, 2.3) * uFine;
      float len = distance(p0, p1);
      a = uAmp * in_ * past * (.30 + .85 * b * b) * mix(1., .80, seg(len, 120., 900.));
      a *= kind > .5 ? uLand : uRest;
      if (kind > .5) { r = max(r, mix(.5, 1.25, seg(uT, 3.4, 4.0))); a = max(a, uAmp * in_ * .9 * uLand); }
    }
    if (uMin > 0.) { a *= sqrt(r / max(r, uMin)); r = max(r, uMin); }
    vec2 d = p1 - p0; float len = length(d);
    vec2 u = len > .01 ? d / len : vec2(1., 0.), n = vec2(-u.y, u.x);
    float R = r * 7. + 2.;
    vec2 q = mix(p0 - u * R, p1 + u * R, aM.y) + n * aM.x * R;
    vL = vec4(mix(-R, len + R, aM.y), aM.x * R, len, r); vA = a;
    if (a < .004) q = vec2(-9e3);
    gl_Position = vec4(q.x / uRes.x * 2. - 1., 1. - q.y / uRes.y * 2., 0., 1.);
  }`.replace(/FAR/g, FAR.toFixed(1));

  const LINE_F = `
  precision highp float;
  varying vec4 vL; varying vec3 vInk, vSplit; varying float vA, vRow;
  uniform vec2 uRes, uOff, uQ[4]; uniform float uDpr, uCs, uRoom; uniform sampler2D uFilm;
  void main(){
    float len = vL.z, r = vL.w, t = len > 1. ? clamp(vL.x / len, 0., 1.) : 1.;
    float dd = length(vec2(vL.x - t * len, vL.y));
    float drawn = smoothstep(30., 180., len);
    float rad = r * mix(.28, 1., pow(t, mix(1., .45, drawn))), px = .5 / uDpr + r * .12;
    float core = (1. - smoothstep(rad - px, rad + px, dd)) * min(1., rad / .5);
    float halo = exp(-dd / (r * 1.7 + .6)) * .26;
    float stretched = smoothstep(4., 40., len);
    /* each colour starts a little further up the tail than the last */
    vec3 run = mix(vec3(1.), smoothstep(vSplit, vSplit + mix(.58, .40, drawn), vec3(t)) * mix(.62, 1., t) * (1. - .55 * drawn * smoothstep(.90, 1., t)), stretched);
    float tip = exp(-length(vec2(vL.x - len, vL.y)) / (r * 2.4 + .5)) * mix(.55, .12, drawn);
    float R = r * 7. + 2., ends = 1. - smoothstep(R * .35, R * .98, dd);   /* gone before the quad is */
    vec3 c = vInk * (run * (core + halo * ends) + tip * ends) * vA;
    vec2 p = vec2(gl_FragCoord.x, uRes.y * uDpr - gl_FragCoord.y) / uDpr;
    if (vRow > .5) c *= 1. - smoothstep(.32, .55, p.y / uRes.y);
    if (uRoom > .5) {                      /* inside the glass, and behind him */
      vec2 d = (p - uOff) / uCs; float e = -1e5;
      for (int i = 0; i < 4; i++) {
        vec2 a = uQ[i], b = i == 0 ? uQ[1] : i == 1 ? uQ[2] : i == 2 ? uQ[3] : uQ[0];
        e = max(e, dot(d - a, normalize(vec2(b.y - a.y, a.x - b.x))));
      }
      vec3 f = texture2D(uFilm, d / vec2(1920., 1080.)).rgb;
      c *= (1. - smoothstep(4. / 255., 13. / 255., max(f.r, max(f.g, f.b)))) * (1. - smoothstep(-1.5, .5, e));
    }
    gl_FragColor = vec4(c, 0.);
  }`;

  /* The room in the light of it, and the glow they come out of. */
  const AIR_F = `
  precision highp float;
  uniform vec2 uRes, uC, uOff, uQ[4]; uniform float uDpr, uCs, uRoom, uOwn, uLit, uGlow, uWhite; uniform sampler2D uFilm;
  void main(){
    vec2 p = vec2(gl_FragCoord.x, uRes.y * uDpr - gl_FragCoord.y) / uDpr, d = (p - uOff) / uCs;
    vec3 f = vec3(0.); float glass = 1., e = -1e5; vec3 col = vec3(0.);
    if (uRoom > .5) {
      for (int i = 0; i < 4; i++) {
        vec2 a = uQ[i], b = i == 0 ? uQ[1] : i == 1 ? uQ[2] : i == 2 ? uQ[3] : uQ[0];
        e = max(e, dot(d - a, normalize(vec2(b.y - a.y, a.x - b.x))));
      }
      f = texture2D(uFilm, d / vec2(1920., 1080.)).rgb;
      float key = 1. - smoothstep(4. / 255., 13. / 255., max(f.r, max(f.g, f.b)));
      glass = key * (1. - smoothstep(-1.5, .5, e));
      col += f * vec3(1., .90, .80) * exp(-max(e, 0.) / 300.) * (1. - key) * uLit;
    }
    float l = length((p - uC) / uRes.y);
    float g = exp(-l * 7.5) * .10 + exp(-l * 1.9) * .06;
    g += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255. * step(.002, uGlow);
    col += mix(mix(vec3(.88, .33, .16), vec3(1., .78, .58), exp(-l * 9.)), vec3(1., .93, .86), uWhite) * g * uGlow * glass;
    gl_FragColor = vec4(col + f * uOwn, uOwn);
  }`;

  let sky = null;
  function program(v, f) {
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; };
    const p = gl.createProgram(), at = {};
    gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f));
    gl.linkProgram(p);
    return { p, u: n => at[n] || (at[n] = gl.getUniformLocation(p, n)) };
  }
  /* Everything up there, for this window. Six corners each, and after this the
     processor does nothing but say what time it is. */
  function setSky() {
    if (sky && sky.w === W && sky.h === H && sky.m === measured) return sky;
    const rnd = seeded(20260820), out = [], F = 1920 * cs, small = W < 600;
    const put = (x, y, z, s, kind, hue) => {
      for (const [side, end] of [[-1, 0], [1, 0], [-1, 1], [-1, 1], [1, 0], [1, 1]]) out.push(x, y, z, s, side, end, kind, hue);
    };
    const count = 2300, deep = PACE.end + FAR;
    for (let i = 0; i < count; i++) {
      const a = rnd() * TAU, r = .07 + Math.pow(rnd(), .62) * 1.5;
      put(Math.cos(a) * r, Math.sin(a) * r * .72, .25 + rnd() * deep, rnd() * 97, 0, rnd());
    }
    /* the ones that stay: on crossings, none of them neighbours */
    const cell = parseFloat(getComputedStyle(rules).getPropertyValue('--sx-grid')) || 40, vx = W / 2, vy = H * .46, home = [];
    const w = measure(), words = [...w.w1, ...w.w2, ...w.w3, ...w.em, w.face, w.sub, w.bot, w.u, w.chip, w.nav, w.cv], clear = (x, y, g) => words.some(b => x > b.x - g && x < b.x + b.w + g && y > b.y - g * .4 && y < b.y + b.h + g * .4);
    const want = small ? 20 : 40, apart = small ? 62 : 104;
    for (let k = 0; k < 4000 && home.length < want; k++) {
      const x = Math.round((.05 + .9 * rnd()) * W / cell) * cell + .5, y = H - Math.round((.30 + .66 * rnd()) * H / cell) * cell - .5;
      if (y < 4 || clear(x, y, 14) || home.some(o => Math.hypot(o[0] - x, o[1] - y) < apart)) continue;
      home.push([x, y]);
    }
    const far = Math.hypot(W / 2, H / 2);
    for (const [x, y] of home) {
      put((x - vx) / F, (y - vy) / F, PACE.end + 1, rnd() * 97, 1, rnd() * .9);
      const t0 = 3.74 + .17 * Math.hypot(x - vx, y - vy) / far + rnd() * .05;   /* once it has stopped */
      for (const [hue, way] of [[0, 1], [0, -1], [1, 1], [1, -1]]) {
        const go = way * cell * (2 + Math.floor(rnd() * 4)), ex = hue ? x : x + go, ey = hue ? y + go : y;
        if (rnd() < .28 || clear(ex, ey, 6) || clear((x + ex) / 2, (y + ey) / 2, 6)) continue;
        put(x, y, go, t0 + rnd() * .05, 2, hue);
      }
    }
    sky = sky || { line: program(LINE_V, LINE_F), air: program('attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}', AIR_F), buf: gl.createBuffer() };
    gl.bindBuffer(gl.ARRAY_BUFFER, sky.buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STATIC_DRAW);
    sky.n = out.length / 8; sky.w = W; sky.h = H; sky.m = measured;
    return sky;
  }

  /* --- the room, lit by the screen --------------------------------------------
     Not a glow laid round the monitor. The streaks are drawn a second time, very
     small, with him and the desk cut out of them, and that picture is spread until
     it is nothing but light. The room's own lamps go down and this comes up in
     their place: each surface gives back what it is, in the colour of whatever is
     crossing the screen beside it, and he stands in the way of it. */
  const ROOM_F = `
  precision highp float;
  uniform vec2 uRes, uC, uOff, uQ[4]; uniform float uDpr, uCs, uRoom, uOwn, uCover, uDim, uGain, uHaze, uRays, uMir, uBack, uGlow;
  uniform sampler2D uFilm, uA, uL, uM;
  float rough(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }   /* even grain: no clumps */
  uniform vec2 uPx;                       /* small pictures, shown big: no corners */
  vec3 four(sampler2D t, vec2 p){ vec2 h = uPx * .75; return (texture2D(t, p + h).rgb + texture2D(t, p - h).rgb + texture2D(t, p + vec2(h.x, -h.y)).rgb + texture2D(t, p + vec2(-h.x, h.y)).rgb) * .25; }
  void main(){
    vec2 p = vec2(gl_FragCoord.x, uRes.y * uDpr - gl_FragCoord.y) / uDpr, d = (p - uOff) / uCs;
    vec2 at = vec2(p.x / uRes.x, 1. - p.y / uRes.y);
    vec3 f = vec3(0.), L = texture2D(uL, at).rgb, col;
    float glass = 1., key = 1., e = -1e5, n = rough(gl_FragCoord.xy), air = 0.;
    if (uRoom > .5) {
      for (int i = 0; i < 4; i++) {
        vec2 a = uQ[i], b = i == 0 ? uQ[1] : i == 1 ? uQ[2] : i == 2 ? uQ[3] : uQ[0];
        e = max(e, dot(d - a, normalize(vec2(b.y - a.y, a.x - b.x))));
      }
      f = texture2D(uFilm, d / vec2(1920., 1080.)).rgb;
      key = 1. - smoothstep(4. / 255., 13. / 255., max(f.r, max(f.g, f.b)));
      glass = key * (1. - smoothstep(-1.5, .5, e));
      air = max(smoothstep(.02, .17, max(f.r, max(f.g, f.b))), smoothstep(0., 34., e));   /* the film is all blocks down in the near-black */
    }
    L = max(mix(vec3(dot(L, vec3(.3, .5, .2))), L, 1.35), 0.) * vec3(1.06, .96, .86);
    col = f * uOwn * uDim + L * uHaze * (.06 + .94 * air);
    if (uRoom > .5) {
      /* a dark wall still shows light on it, and everything keeps its own colour; the
         black edge of the monitor itself stays black */
      float m = max(f.r, max(f.g, f.b)), edge = mix(smoothstep(.04, .15, m), 1., max(smoothstep(14., 40., e), 1. - smoothstep(-20., -5., e)));
      col += f * edge * pow(max(m, .03), -.34) * L * uGain * (1. - key) * mix(.36, 1., smoothstep(-50., 60., e));   /* his back is to us: only the edge of him */
      /* the desk is lacquered: what is on the screen lies in it, upside down and soft */
      float foot = mix(uQ[3].y, uQ[2].y, clamp((d.x - uQ[3].x) / (uQ[2].x - uQ[3].x), 0., 1.)), under = d.y - foot;
      if (under > 0.) col += f * edge * four(uM, at) * uMir * exp(-under / 240.) * (1. - key);
    }
    /* light in the air, with his shadow in it */
    col += four(uA, at) * uRays * (.03 + .97 * air);
    float l = length((p - uC) / uRes.y), g = exp(-l * 7.5) * .10 + exp(-l * 1.9) * .06;
    col += (mix(vec3(.88, .33, .16), vec3(1., .78, .58), exp(-l * 9.)) * g * uGlow + vec3(.010, .010, .013) * uBack) * glass;
    col += (n - .5) / 255.;
    gl_FragColor = vec4(max(col, 0.), uCover);
  }`;
  const SOFT_F = `
  precision highp float;
  uniform vec2 uRes, uC, uOff, uQ[4]; uniform float uDpr, uCs, uDesk, uSpan, uFall; uniform sampler2D uS;
  vec3 small(vec2 p){ return texture2D(uS, vec2(p.x / uRes.x, 1. - p.y / uRes.y)).rgb; }
  void main(){
    vec2 p = vec2(gl_FragCoord.x, uRes.y * uDpr - gl_FragCoord.y) / uDpr;
    vec3 s = vec3(0.); float w = 1., all = 0.;
    if (uDesk > .5) {
      vec2 d = (p - uOff) / uCs;
      float foot = mix(uQ[3].y, uQ[2].y, clamp((d.x - uQ[3].x) / (uQ[2].x - uQ[3].x), 0., 1.)), under = d.y - foot;
      if (under > -12.) for (int i = 0; i < 12; i++) {
        float k = (float(i) + .5) / 12.;
        s += small(vec2(d.x + (fract(k * 5.) - .5) * 26., foot - max(under, 0.) * (1.1 + k * .9) - 6.) * uCs + uOff); all += 1.;
      }
    } else for (int i = 0; i < 14; i++) { s += small(mix(p, uC, (float(i) + .5) / 14. * uSpan)) * w; all += w; w *= uFall; }
    gl_FragColor = vec4(s / max(all, 1.), 1.);
  }`;
  const SPREAD_V = 'attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}';
  const DOWN_F = `precision highp float;varying vec2 v;uniform sampler2D uS;uniform vec2 uH;
  void main(){gl_FragColor=(texture2D(uS,v)*4.+texture2D(uS,v+uH)+texture2D(uS,v-uH)+texture2D(uS,v+vec2(uH.x,-uH.y))+texture2D(uS,v+vec2(-uH.x,uH.y)))/8.;}`;
  const UP_F = `precision highp float;varying vec2 v;uniform sampler2D uS;uniform vec2 uH;uniform float uK;
  void main(){vec4 c=texture2D(uS,v)*4.;
  c+=(texture2D(uS,v+vec2(uH.x,0.))+texture2D(uS,v-vec2(uH.x,0.))+texture2D(uS,v+vec2(0.,uH.y))+texture2D(uS,v-vec2(0.,uH.y)))*2.;
  c+=texture2D(uS,v+uH)+texture2D(uS,v-uH)+texture2D(uS,v+vec2(uH.x,-uH.y))+texture2D(uS,v+vec2(-uH.x,uH.y));
  gl_FragColor=c/16.*uK;}`;

  let lamp = null;
  function setLamp() {
    if (lamp && lamp.w === W && lamp.h === H) return lamp;
    if (lamp) for (const l of [...lamp.at, lamp.pre, lamp.air, lamp.desk]) { gl.deleteTexture(l.t); gl.deleteFramebuffer(l.f); }
    /* finer than eight bits where there is such a thing: this is stretched a long way */
    const half = gl.getExtension('OES_texture_half_float'); gl.getExtension('OES_texture_half_float_linear'); gl.getExtension('EXT_color_buffer_half_float');
    const k = 256 / Math.max(W, H), at = [];
    const level = (w, h, type) => {
      const t = gl.createTexture(), f = gl.createFramebuffer();
      gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, type, null);
      for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return { t, f, w, h, ok: gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE };
    };
    gl.activeTexture(gl.TEXTURE1);
    let type = half ? half.HALF_FLOAT_OES : gl.UNSIGNED_BYTE;
    const w0 = Math.round(W * k), h0 = Math.round(H * k);
    let first = level(w0, h0, type);
    if (!first.ok) { type = gl.UNSIGNED_BYTE; first = level(w0, h0, type); }
    at.push(first);
    for (let i = 1; i < 6; i++) at.push(level(Math.max(3, w0 >> i), Math.max(3, h0 >> i), type));
    const pre = level(w0, h0, type), air = level(w0, h0, type), desk = level(w0, h0, type);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    lamp = { w: W, h: H, k, at, pre, air, desk, soft: lamp ? lamp.soft : program('attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}', SOFT_F), room: lamp ? lamp.room : program('attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}', ROOM_F),
             down: lamp ? lamp.down : program(SPREAD_V, DOWN_F), up: lamp ? lamp.up : program(SPREAD_V, UP_F) };
    return lamp;
  }
  function full(p) {
    gl.useProgram(p.p); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    const a = gl.getAttribLocation(p.p, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    return () => { gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disableVertexAttribArray(a); };
  }
  function spread() {
    const { at, down, up } = lamp, go = (prog, from, to, k) => {
      const draw = full(prog);
      gl.bindFramebuffer(gl.FRAMEBUFFER, to.f); gl.viewport(0, 0, to.w, to.h); gl.bindTexture(gl.TEXTURE_2D, from.t);
      gl.uniform1i(prog.u('uS'), 1); gl.uniform2f(prog.u('uH'), 1 / from.w, 1 / from.h); if (k) gl.uniform1f(prog.u('uK'), k);
      draw();
    };
    gl.activeTexture(gl.TEXTURE1);
    for (let i = 1; i < at.length; i++) go(down, at[i - 1], at[i]);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = at.length - 1; i > 1; i--) go(up, at[i], at[i - 1], 1.15);
    gl.disable(gl.BLEND);
  }

  function paintStreaks(T, lit) {
    if (!startGL()) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, glcv.width, glcv.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const wake = smooth(seg(T, .95, 1.55)), handed = smooth(seg(T, 3.72, 4.3));
    rules.style.opacity = (.55 * handed).toFixed(3);
    if (wake <= 0 || T > 4.62 || !ready(T)) return;
    const { line, air, buf, n } = setSky(), room = inRoom(T), at = onScreen(T), [cx, cy] = aim(at), q = glassAt(at);
    const pace = PACE.v(T) / PACE.top;
    const common = (p, scale) => {
      gl.uniform2f(p.u('uRes'), W, H); gl.uniform2f(p.u('uC'), cx, cy); gl.uniform2f(p.u('uOff'), ox, oy);
      gl.uniform1f(p.u('uDpr'), scale || dpr); gl.uniform1f(p.u('uCs'), cs); gl.uniform1f(p.u('uRoom'), room ? 1 : 0); gl.uniform2fv(p.u('uQ'), q);
    };
    const lines = (scale, min) => {
      gl.useProgram(line.p); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      const p = gl.getAttribLocation(line.p, 'aP'), m = gl.getAttribLocation(line.p, 'aM');
      gl.enableVertexAttribArray(p); gl.enableVertexAttribArray(m);
      gl.vertexAttribPointer(p, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribPointer(m, 4, gl.FLOAT, false, 32, 16);
      common(line, scale);
      gl.uniform1f(line.u('uF'), 1920 * cs); gl.uniform1f(line.u('uZ'), PACE.z(T)); gl.uniform1f(line.u('uZ0'), PACE.z(T - SHUTTER));
      gl.uniform1f(line.u('uT'), T); gl.uniform1f(line.u('uAmp'), wake); gl.uniform1f(line.u('uFine'), W < 600 ? 1.25 : 1); gl.uniform1f(line.u('uMin'), min);
      gl.uniform1f(line.u('uRest'), 1 - smooth(seg(T, 3.42, 3.98))); gl.uniform1f(line.u('uLand'), 1 - smooth(seg(T, 4.02, 4.5)));
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      gl.drawArrays(gl.TRIANGLES, 0, n);
      gl.disable(gl.BLEND); gl.disableVertexAttribArray(p); gl.disableVertexAttribArray(m);
    };
    const ahead = wake * (.12 + 1.1 * pace) * (1 - seg(T, 3.5, 4.0)), own = room ? seg(T, 1.1, 1.4) : 0;
    const shine = lit ? 1 - smooth(seg(T, 3.2, 3.8)) : 0;

    if (shine > 0) {
      const { at: small, k } = setLamp(), l = lamp;
      gl.bindFramebuffer(gl.FRAMEBUFFER, small[0].f); gl.viewport(0, 0, small[0].w, small[0].h); gl.clear(gl.COLOR_BUFFER_BIT);
      let draw = full(air);                            /* the screen coming on, before there is anything on it */
      common(air, small[0].h / H); gl.uniform1f(air.u('uOwn'), 0); gl.uniform1f(air.u('uLit'), 0);
      gl.uniform1f(air.u('uGlow'), wake * .9); gl.uniform1f(air.u('uWhite'), 1); draw();
      lines(small[0].h / H, .75 / k);
      if (room) for (const [from, to, span, fall] of [[small[0], l.pre, .07, 1], [l.pre, l.air, .72, .915], [small[0], l.desk, 0, 1]]) {
        draw = full(l.soft); common(l.soft, small[0].h / H);
        gl.bindFramebuffer(gl.FRAMEBUFFER, to.f); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, from.t);
        gl.uniform1f(l.soft.u('uSpan'), span); gl.uniform1f(l.soft.u('uFall'), fall);
        gl.uniform1i(l.soft.u('uS'), 1); gl.uniform1f(l.soft.u('uDesk'), to === l.desk ? 1 : 0); draw();
      }
      spread();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, glcv.width, glcv.height);

      /* the lamps go down as it comes on, and are back up before there is a page */
      const down = LAMP.down * smooth(seg(T, 1.1, 1.95)) * (1 - seg(T, 2.86, 3.0));
      const r = l.room; draw = full(r); common(r);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, l.air.t); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, l.desk.t); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, small[1].t); gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(r.u('uFilm'), 0); gl.uniform1i(r.u('uA'), 1); gl.uniform1i(r.u('uL'), 2); gl.uniform1i(r.u('uM'), 3); gl.uniform2f(r.u('uPx'), 1 / l.air.w, 1 / l.air.h);
      gl.uniform1f(r.u('uOwn'), own); gl.uniform1f(r.u('uCover'), room ? own : down); gl.uniform1f(r.u('uDim'), 1 - down);
      gl.uniform1f(r.u('uGain'), LAMP.gain * shine * (1 - .35 * pace)); gl.uniform1f(r.u('uHaze'), LAMP.haze * shine); gl.uniform1f(r.u('uMir'), LAMP.desk * shine);
      gl.uniform1f(r.u('uRays'), LAMP.rays * shine * smooth(seg(pace, .05, .7))); gl.uniform1f(r.u('uBack'), wake * shine); gl.uniform1f(r.u('uGlow'), ahead);
      draw();
    } else {
      const draw = full(air); common(air);
      gl.uniform1f(air.u('uOwn'), own); gl.uniform1f(air.u('uLit'), lit ? 0 : wake * (.18 + 1.5 * pace)); gl.uniform1f(air.u('uGlow'), ahead); gl.uniform1f(air.u('uWhite'), 0);
      draw();
    }
    lines(dpr, 0);
  }
  const LAMP = { gain: 4.4, haze: .12, rays: .24, desk: 1.5, down: .22 };

  /* ==========================================================================
     The seam with the page
     ========================================================================== */
  /* Where in the arrival the real pieces are allowed to begin. The streaks had
     nothing to say once the hero started; these do, so the hero waits a beat and
     then takes the same total time to be up. */
  const REMAP = { now: 0, streaks: .08, glow: .08, pixels: .16, layers: .2, magnet: .12 };
  const heroWas = SX.hero, dustWas = SX.dust;
  const q = new URLSearchParams(location.search).get('approach');
  let T = 0, pDust = 0;
  mode = REMAP[q] === undefined ? 'glow' : q;

  SX.hero = k => { lastK = seg(k, REMAP[mode], 1); heroWas(lastK); };
  SX.dust = p => { pDust = p; if (mode === 'now') dustWas(p); };
  SX.approachFilm = (pFilm, pHero) => {
    T = pHero > 0 ? FILM + TAIL * pHero : pFilm * FILM;
    paint();
  };
  function paint() {
    if (reduced || mode === 'now') return;
    if (!W) size();
    if (mode === 'streaks' || mode === 'glow') paintStreaks(T, mode === 'glow'); else if (mode === 'pixels') paintPixels(T); else if (mode === 'layers') paintLayers(T); else paintMagnet(T);
  }
  function setMode(m) {
    mode = m;
    rules.style.opacity = '';
    gl2d.style.display = m === 'layers' || m === 'magnet' ? 'block' : 'none';
    glcv.style.display = m === 'pixels' || m === 'streaks' || m === 'glow' ? 'block' : 'none';
    dustWas(m === 'now' ? pDust : 0);
    for (const b of bar.querySelectorAll('[data-m]')) b.setAttribute('aria-pressed', b.dataset.m === m);
    const u = new URL(location.href); u.searchParams.set('approach', m); history.replaceState(history.state, '', u);
    paint();
  }

  /* --- the switch ---------------------------------------------------------- */
  const css = document.createElement('style');
  css.textContent = `
  .apx{position:fixed;left:16px;bottom:16px;z-index:90;display:flex;gap:2px;padding:4px;border-radius:99px;
    background:rgba(20,20,20,.92);border:1px solid rgba(244,241,236,.16);font:500 13px/1 Satoshi,sans-serif;transition:opacity .25s,visibility .25s}
  .apx[data-off]{opacity:0;visibility:hidden}
  .apx button{all:unset;box-sizing:border-box;cursor:pointer;height:32px;padding:0 12px;display:grid;place-items:center;border-radius:99px;color:rgba(244,241,236,.7)}
  .apx button:hover{color:#f4f1ec}
  .apx button[aria-pressed=true]{background:#f4f1ec;color:#0a0a0a}
  .apx button:focus-visible{outline:2px solid #e0542a;outline-offset:1px}
  .apx .re{color:#f4f1ec;border-left:1px solid rgba(244,241,236,.16);border-radius:0 99px 99px 0;margin-left:4px;padding:0 12px}
  @media (max-width:600px){.apx{left:8px;bottom:10px;font-size:11.5px}.apx button{padding:0 6.5px}.apx .re{padding:0 8px;margin-left:2px}}`;
  document.head.appendChild(css);
  const bar = document.createElement('div');
  bar.className = 'apx'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Prototype: what fills the dive');
  /* The others still open from their own links; the comparison now is these three. */
  bar.innerHTML = [['now', 'Now'], ['streaks', 'Streaks'], ['glow', 'Streaks + Glow'], ['pixels', 'Pixels'], ['layers', 'Layers'], ['magnet', 'Magnet']]
    .filter(([m]) => ['now', 'streaks', 'glow'].includes(m) || m === mode)
    .map(([m, n]) => `<button type="button" data-m="${m}">${n}</button>`).join('') + '<button type="button" class="re">Replay</button>';
  document.body.appendChild(bar);
  let wait = 0;
  function replay() {
    clearTimeout(wait);
    scrollTo(0, 0);
    /* let the page's own smoothing get back to the desk, then press the button: until
       it has, the button is not taking clicks */
    const t0 = performance.now();
    (function again() {
      if (T > .03 && performance.now() - t0 < 12000) { wait = setTimeout(again, 60); return; }
      wait = setTimeout(() => cta.click(), 420);
    })();
  }
  bar.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.m) setMode(b.dataset.m);
    replay();
  });
  new IntersectionObserver(([e]) => bar.toggleAttribute('data-off', !e.isIntersecting)).observe(sEnter);

  addEventListener('resize', () => { size(); paint(); }, { passive: true });
  size(); setMode(mode);
  dispatchEvent(new Event('scroll'));                 /* one turn of the page's loop, to pick up where it is */
})();
