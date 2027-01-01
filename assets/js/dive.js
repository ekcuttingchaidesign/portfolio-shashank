/* ============================================================================
   THE DIVE: what fills it between the monitor and the hero.

   Points of light hang in the monitor; the camera gets going and each one is
   drawn out by exactly as far as it moved while the shutter was open, so how
   long they are IS how fast you are going, and a stopped one is a point again.
   White light comes apart at the tail into the three colours a screen makes it
   from. And they arrive somewhere: the last of them come to rest on crossings
   of the page's own grid, and the light runs off along its lines.

   Every picture here is a pure function of one number, T, like the rest of the
   scrub: scroll back and it runs backwards, stop and it stops.

     T   0 -> 3.03   seconds of the film
         3.03 -> 4.7 the hero's arrival, counted at the film's own rate

   Nothing is drawn over the man or his desk. The glass is pure black in the
   film and nothing else is, so the film is its own mask.

   It takes over from the plain specks in sections.js (paintDust), which are
   still what a browser without WebGL gets. index.html calls SX.dive with the
   two numbers every frame. Not loaded in the holiday season, when the snow has
   the dive (docs/holiday-snow.md); ?holiday=0 shows this on any day.
   ========================================================================== */
(() => {
  'use strict';

  const SX = window.SX = window.SX || {};
  const layer = document.getElementById('sx-hero-layer');
  const field = document.getElementById('sx-hero-field');
  const rules = field && field.querySelector('.sx-rules');
  const film  = document.getElementById('v-enter');
  const old   = document.getElementById('sx-dust');
  if (!layer || !rules || !film || !SX.hero || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const cv = document.createElement('canvas');
  const gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return;
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:none';
  field.after(cv);

  const FILM = 3.0333, TAIL = 150 / 90;
  const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const seg = (v, a, b) => clamp01((v - a) / (b - a));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = t => t * t * (3 - 2 * t);
  let T = 0;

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
    const w = layer.clientWidth, h = layer.clientHeight, r = Math.min(devicePixelRatio || 1, 2);
    if (w === W && h === H && r === dpr) return;
    W = w; H = h; dpr = r;
    cs = Math.max(W / 1920, H / 1080);
    ox = (W - 1920 * cs) / 2; oy = (H - 1080 * cs) / 2;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    stale = true;
  }
  /* The point the camera is heading for: the middle of the glass while there is
     a glass, the page's own vanishing point once there is not. */
  function aim(T) {
    const q = glassAt(T), t = smooth(seg(T, 2.2, 2.9));
    const gx = (q[0] + q[2] + q[4] + q[6]) / 4 * cs + ox, gy = (q[1] + q[3] + q[5] + q[7]) / 4 * cs + oy;
    return [lerp(gx, W / 2, t), lerp(gy, H * .46, t)];
  }

  /* --- the film's picture ---------------------------------------------------
     The frame that is actually on screen, and when it is from. While the page
     scrubs, the picture runs a frame or two behind the scroll and cannot be read
     in between, so it is read the moment it is shown, and everything that has to
     line up with the monitor goes by ITS time and not by the scroll's. */
  let shown = -1;
  const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  probe.canvas.width = probe.canvas.height = 2;
  function grab(t) {
    if (!kit || t < .8 || t > 2.95) return;
    probe.clearRect(0, 0, 2, 2);
    probe.drawImage(film, 0, 0, 2, 2);
    if (probe.getImageData(0, 0, 1, 1).data[3] !== 255) return;   /* nothing came: keep the last one */
    gl.bindTexture(gl.TEXTURE_2D, kit.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, film);
    shown = t;
    paint();
  }
  if (film.requestVideoFrameCallback) {
    film.requestVideoFrameCallback(function each(now, f) { film.requestVideoFrameCallback(each); grab(f.mediaTime); });
  } else film.addEventListener('seeked', () => grab(film.currentTime));
  /* the desk is still in shot, by the scroll or by a picture that is a frame behind it */
  const inRoom = T => T < 2.87 || (T < 3.06 && shown > T - .25 && shown < 2.84);
  const ready = T => !inRoom(T) || Math.abs(shown - T) < .6;

  /* --- the lights ----------------------------------------------------------- */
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
  uniform vec2 uRes, uC; uniform float uF, uZ, uZ0, uT, uAmp, uRest, uLand, uFine;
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
  uniform vec2 uRes, uC, uOff, uQ[4]; uniform float uDpr, uCs, uRoom, uOwn, uLit, uGlow; uniform sampler2D uFilm;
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
    col += mix(vec3(.88, .33, .16), vec3(1., .78, .58), exp(-l * 9.)) * g * uGlow * glass;
    gl_FragColor = vec4(col + f * uOwn, uOwn);
  }`;

  /* --- what the card holds -------------------------------------------------- */
  let kit = null;
  function setKit() {
    let bad = false;
    const program = (v, f) => {
      const p = gl.createProgram(), at = {};
      for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
        const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('dive:', gl.getProgramInfoLog(p)); bad = true; }
      return { p, u: n => at[n] || (at[n] = gl.getUniformLocation(p, n)), a: n => gl.getAttribLocation(p, n) };
    };
    const line = program(LINE_V, LINE_F), air = program('attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}', AIR_F);
    if (bad) { if (!gl.isContextLost()) handBack(); return false; }
    const quad = gl.createBuffer(), sky = gl.createBuffer(), tex = gl.createTexture();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    kit = { line, air, quad, sky, tex, n: 0 };
    stale = true;
    return true;
  }

  /* Where the landed page keeps its words and blocks, so that no light comes to
     rest behind one. The hero is stood up for the length of one measurement. */
  function blocks() {
    heroWas(.998);
    const o = layer.getBoundingClientRect(), one = '.sx-copy[data-copy="0"] ';
    const on = [one + '.sx-w1', one + '.sx-w2', one + '.sx-w3', one + '.sx-em i', '.sx-face', '.sx-hero-sub', '.sx-mascot', '.sx-ushape', '.sx-side-block'];
    const out = [...layer.querySelectorAll(on)].map(el => { const r = el.getBoundingClientRect(); return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height }; });
    for (const id of ['sx-nav', 'sx-resume']) {           /* these two are fixed to the window */
      const el = document.getElementById(id), r = el && el.getBoundingClientRect();
      if (r) out.push({ x: r.left, y: r.top, w: r.width, h: r.height });
    }
    heroWas(lastK);
    return out;
  }
  /* Everything up there, for this window. Six corners each, and after this the
     processor does nothing but say what time it is. */
  let stale = true;
  function setSky() {
    if (!stale) return;
    stale = false;
    let seed = 20260820;                                  /* the same sky on every visit */
    const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    const out = [], F = 1920 * cs, small = W < 600;
    const put = (x, y, z, s, kind, hue) => {
      for (const [side, end] of [[-1, 0], [1, 0], [-1, 1], [-1, 1], [1, 0], [1, 1]]) out.push(x, y, z, s, side, end, kind, hue);
    };
    for (let i = 0; i < 2300; i++) {
      const a = rnd() * Math.PI * 2, r = .07 + Math.pow(rnd(), .62) * 1.5;
      put(Math.cos(a) * r, Math.sin(a) * r * .72, .25 + rnd() * (PACE.end + FAR), rnd() * 97, 0, rnd());
    }
    /* the ones that stay: on crossings, none of them neighbours */
    const cell = parseFloat(getComputedStyle(rules).getPropertyValue('--sx-grid')) || 40, vx = W / 2, vy = H * .46, home = [];
    const taken = blocks(), clear = (x, y, g) => taken.some(b => x > b.x - g && x < b.x + b.w + g && y > b.y - g * .4 && y < b.y + b.h + g * .4);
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
    gl.bindBuffer(gl.ARRAY_BUFFER, kit.sky);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STATIC_DRAW);
    kit.n = out.length / 8;
  }

  /* --- one picture ---------------------------------------------------------- */
  function paint() {
    rules.style.opacity = (.55 * smooth(seg(T, 3.72, 4.3))).toFixed(3);
    const wake = smooth(seg(T, .95, 1.55)), on = wake > 0 && T <= 4.62 && !gl.isContextLost();
    cv.style.display = on ? 'block' : 'none';
    if (!on) return;
    if (!kit && !setKit()) return;
    size();
    setSky();
    gl.viewport(0, 0, cv.width, cv.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (!ready(T)) return;
    const { line, air } = kit, room = inRoom(T), at = room ? shown : T, [cx, cy] = aim(at), q = glassAt(at);
    const pace = PACE.v(T) / PACE.top;
    const use = (p, own) => {
      gl.useProgram(p.p);
      gl.uniform2f(p.u('uRes'), W, H); gl.uniform2f(p.u('uC'), cx, cy); gl.uniform2f(p.u('uOff'), ox, oy);
      gl.uniform1f(p.u('uDpr'), dpr); gl.uniform1f(p.u('uCs'), cs); gl.uniform1f(p.u('uRoom'), room ? 1 : 0); gl.uniform2fv(p.u('uQ'), q);
      for (const k in own) gl.uniform1f(p.u(k), own[k]);
    };
    gl.bindTexture(gl.TEXTURE_2D, kit.tex);

    use(air, { uOwn: room ? seg(T, 1.1, 1.4) : 0, uLit: wake * (.18 + 1.5 * pace), uGlow: wake * (.12 + 1.1 * pace) * (1 - seg(T, 3.5, 4.0)) });
    gl.bindBuffer(gl.ARRAY_BUFFER, kit.quad);
    const a = air.a('a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disableVertexAttribArray(a);

    use(line, {
      uF: 1920 * cs, uZ: PACE.z(T), uZ0: PACE.z(T - SHUTTER), uT: T, uAmp: wake, uFine: W < 600 ? 1.25 : 1,
      uRest: 1 - smooth(seg(T, 3.42, 3.98)), uLand: 1 - smooth(seg(T, 4.02, 4.5))
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, kit.sky);
    const p = line.a('aP'), m = line.a('aM');
    gl.enableVertexAttribArray(p); gl.enableVertexAttribArray(m);
    gl.vertexAttribPointer(p, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribPointer(m, 4, gl.FLOAT, false, 32, 16);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.drawArrays(gl.TRIANGLES, 0, kit.n);
    gl.disable(gl.BLEND); gl.disableVertexAttribArray(p); gl.disableVertexAttribArray(m);
  }

  /* --- the seam with the page ----------------------------------------------- */
  /* The hero waits a beat for the lights, then takes the same total time to be up. */
  const heroWas = SX.hero, dustWas = SX.dust;
  let lastK = 0;
  SX.hero = k => { lastK = seg(k, .08, 1); heroWas(lastK); };
  SX.dust = () => {};
  if (old) old.style.display = 'none';
  SX.dive = (pFilm, pHero) => {
    const t = pHero > 0 ? FILM + TAIL * pHero : pFilm * FILM;
    if (t === T) return;
    T = t;
    paint();
  };

  /* A card that will not take the shaders: the plain specks carry on as before. */
  function handBack() {
    SX.hero = heroWas; SX.dust = dustWas; SX.dive = null;
    if (old) old.style.display = '';
    rules.style.opacity = '';
    cv.remove();
  }

  /* A phone takes the card back from a tab it has put away. */
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); kit = null; shown = -1; cv.style.display = 'none'; });
  cv.addEventListener('webglcontextrestored', () => { if (setKit()) { grab(film.currentTime); paint(); } });
  addEventListener('resize', paint, { passive: true });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { stale = true; });

  /* The building is done while nobody is waiting for it, and not in the middle of
     the dive. Further down the page there is nothing to get ready for yet. */
  const early = () => { if (!kit && T < .9 && !gl.isContextLost() && setKit()) { size(); setSky(); } };
  const idle = window.requestIdleCallback || (f => setTimeout(f, 300));
  const soon = () => idle(early, { timeout: 2500 });
  if (document.readyState === 'complete') soon(); else addEventListener('load', soon, { once: true });

  rules.style.opacity = '0';
  dispatchEvent(new Event('scroll'));                     /* one turn of the page's loop, to pick up where it is */
})();
