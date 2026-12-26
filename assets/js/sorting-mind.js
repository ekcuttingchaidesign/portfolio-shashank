/* ============================================================================
   What the hat finds in his head (?cut=hat).

   Four things, and each of them is one line: the thread that went in at the hat's
   mouth comes out at its tip and draws them. A line that never leaves the paper has
   to go over some of itself twice, and which parts it goes over is most of the
   drawing. Each is in a box 200 square, y down, as an SVG path of M, L, C and Q.
   ========================================================================== */
import { lerp } from './sorting-kit.js';

const f = n => n.toFixed(1), J = (...a) => a.map(v => typeof v === 'number' ? f(v) : v).join(' ');
function telescope() {
  const E = [30, 118], O = [158, 40], L = Math.hypot(O[0] - E[0], O[1] - E[1]), d = [(O[0] - E[0]) / L, (O[1] - E[1]) / L], n = [-d[1], d[0]];
  const at = (t, w) => [E[0] + d[0] * L * t + n[0] * w, E[1] + d[1] * L * t + n[1] * w], l = (t, w) => 'L ' + J(...at(t, w)) + ' ';
  const arc = (t, w0, w1, bow) => { const a = at(t + bow, w0 * .72), b = at(t + bow, w1 * .72); return 'C ' + J(...a, ...b, ...at(t, w1)) + ' '; };
  let s = 'M ' + J(...at(1, -17)) + ' ';
  s += arc(1, -17, 17, .055) + arc(1, 17, -17, -.055);          // the glass
  s += l(.80, -17) + arc(.80, -17, 17, .05) + arc(.80, 17, -12, .045) + l(.80, -12);
  s += l(.42, -12) + arc(.42, -12, 12, .035) + arc(.42, 12, -8, .03) + l(.42, -8);
  s += l(.12, -8) + l(.10, -10.5) + l(.0, -10.5) + arc(0, -10.5, 10.5, -.03) + l(.10, 10.5) + l(.12, 8) + l(.42, 8) + l(.42, 12);
  const k = at(.60, 12), p = [k[0] + 5, k[1] + 13];
  s += l(.60, 12) + `L ${J(p[0] - 4, p[1] - 4)} C ${J(p[0] - 12, p[1] + 4, p[0] - 2, p[1] + 13, p[0] + 5, p[1] + 6)} C ${J(p[0] + 11, p[1], p[0] + 3, p[1] - 8, p[0] - 3, p[1] - 3)} `;
  const leg = (x, y, w) => `L ${J(p[0] + (x - p[0]) * .08 - w, p[1] + 6)} L ${J(x - 1.6, y)} L ${J(x + 1.6, y)} L ${J(p[0] + (x - p[0]) * .08 + w, p[1] + 6)} `;
  s += leg(p[0] - 48, 188, 2.6) + leg(p[0] + 4, 196, 2.6);
  s += `L ${J(p[0] + 5, p[1] + 5)} L ${J(p[0] + 50, 186)} L ${J(p[0] + 53.4, 185)} L ${J(p[0] + 9, p[1] + 1)} `;
  s += `C ${J(p[0] + 16, p[1] - 4, ...at(.72, 20), ...at(.80, 17))} ` + l(1, 17);
  return s;
}
function book() {
  let s = `M 180 50 L 180 139 C 150 128 116 132 100 149 C 118 137 152 134 188 148 L 188 57 L 180 55 L 180 50
   C 150 38 114 42 100 58 L 100 132 C 108 111 130 99 151 103 C 148 76 147 44 153 17 C 128 11 104 30 100 58
   C 86 42 50 38 20 50 L 20 139 C 50 128 84 132 100 149 C 82 137 48 134 12 148 L 12 57 L 20 55 C 24 60 26 66 32 67 `;
  /* and it is written on: one line of it, back and forth, never quite finished */
  const row = [67, 80, 93, 106], hum = (x0, x1, y0, y1) => { let r = ''; const n = 5; for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, m = (a + b) / 2, X = t => x0 + (x1 - x0) * t, Y = t => y0 + (y1 - y0) * t - 5 * Math.sin(t * Math.PI) * .6; r += `Q ${J(X(m), Y(m) + (i % 2 ? 2.4 : -2.4), X(b), Y(b))} `; } return r; };
  s += hum(32, 86, 67, 73) + `C 92 74 92 86 86 86 ` + hum(86, 32, 86, 80) + `C 26 80 26 92 32 93 ` + hum(32, 86, 93, 99) + `C 92 100 92 112 86 112 ` + hum(86, 48, 112, 108);
  return s;
}
function diadem() {
  const cx = 100, cy = 158, D = Math.PI / 180, on = (a, rx, ry, m) => [cx + m * Math.cos(a * D) * rx, cy - Math.sin(a * D) * ry], n = 8;
  const base = (i, m) => on(-14 + i * 11.4, 60, 66, m), tip = (i, m) => { const u = i / (n - 1), len = 24 + 26 * Math.sin(Math.PI * (.18 + .66 * u)); return on(-15 + i * 9.6, 62 + len, 68 + len * .98, m); };
  /* A feather goes out along its lower edge and comes back along its upper one. */
  const feather = (i, m, back) => {
    const a = base(i, m), b = base(i + 1, m), t = tip(i, m), u = [t[0] - (a[0] + b[0]) / 2, t[1] - (a[1] + b[1]) / 2], l = Math.hypot(...u), q = [-u[1] / l * m, u[0] / l * m], w = 5.2;
    const e1 = [a[0] + u[0] * .55 + q[0] * w, a[1] + u[1] * .55 + q[1] * w], e2 = [b[0] + u[0] * .60 - q[0] * w * .2, b[1] + u[1] * .60 - q[1] * w * .2];
    const k1 = [t[0] - u[0] * .12 + q[0] * w * .9, t[1] - u[1] * .12 + q[1] * w * .9], k2 = [t[0] + u[0] * .03 - q[0] * w * .7, t[1] + u[1] * .03 - q[1] * w * .7];
    return back ? `C ${J(...e2, ...k2, ...t)} C ${J(...k1, ...e1, ...a)} ` : `C ${J(...e1, ...k1, ...t)} C ${J(...k2, ...e2, ...b)} `;
  };
  const A = base(0, 1), Z = base(n, 1), z = base(n, -1), a = base(0, -1), foot = [A[0] - 6, A[1] + 2];
  let s = `M 100 122 C 93 114 94 106 100 98 C 106 106 107 114 100 122 C 94 114 95 107 100 98 L 100 91 C 124 92 146 118 ${J(...foot)} L ${J(...A)} `;
  for (let i = 0; i < n; i++) s += feather(i, 1);
  /* the stone in the middle, twice round, and a small point over it */
  s += `C ${J(Z[0] - 3, Z[1] - 8, 108, 62, 100, 48)} C ${J(92, 62, z[0] + 3, z[1] - 8, ...z)} `;
  s = s.replace(/C [^C]*C [^C]*$/, `C ${J(Z[0] + 1, Z[1] - 10, 106, 58, 100, 46)} C ${J(88, 58, 87, 78, 100, 87)} C ${J(113, 78, 112, 58, 100, 46)} C ${J(93, 60, 92, 74, 100, 81)} C ${J(108, 74, 107, 60, 100, 46)} C ${J(94, 58, z[0] - 1, z[1] - 10, ...z)} `);
  for (let i = n - 1; i >= 0; i--) s += feather(i, -1, true);
  return s + `L ${J(200 - foot[0], foot[1])} C 54 118 76 92 100 91`;
}
function quill() {
  return `M 172 10 C 178 40 170 62 156 82 L 146 84 L 152 90 C 144 104 134 112 122 120 L 113 118 L 116 126 C 106 134 94 138 82 138
   C 74 128 72 112 76 98 L 86 98 L 79 88 C 82 76 88 66 97 56 L 106 60 L 102 50 C 122 28 148 16 172 10
   C 134 46 100 90 82 138 C 74 152 66 164 56 176 L 49 184 L 52 172 C 60 160 68 148 78 134
   M 0 0`.replace(/\s+M 0 0/, '') + ` C 68 150 58 166 49 184 C 60 192 74 186 80 176 C 84 168 76 164 74 174 C 72 188 90 190 98 178 C 104 168 95 164 93 174 C 91 188 108 190 116 178 C 122 168 113 164 111 174 C 109 190 128 188 142 184 C 156 180 170 180 186 184`;
}

/* A path as points, evenly along it, in a box one wide with the middle at 0. */
export function trace(d, step) {
  const n = d.match(/[MLCQ]|-?[\d.]+/g), raw = []; let i = 0, c = '', x = 0, y = 0;
  const num = () => +n[i++], go = (px, py) => { raw.push([px, py]); x = px; y = py; };
  while (i < n.length) {
    if (/[A-Z]/.test(n[i])) c = n[i++];
    if (c === 'M' || c === 'L') go(num(), num());
    else {
      const p = [[x, y]]; for (let k = c === 'C' ? 3 : 2; k--;) p.push([num(), num()]);
      const m = Math.max(4, Math.ceil(p.slice(1).reduce((s, q, k) => s + Math.hypot(q[0] - p[k][0], q[1] - p[k][1]), 0) / 1.5));
      const at = (t, a) => c === 'C' ? (1 - t) ** 3 * p[0][a] + 3 * t * (1 - t) ** 2 * p[1][a] + 3 * t * t * (1 - t) * p[2][a] + t ** 3 * p[3][a] : (1 - t) ** 2 * p[0][a] + 2 * t * (1 - t) * p[1][a] + t * t * p[2][a];
      for (let k = 1; k <= m; k++) go(at(k / m, 0), at(k / m, 1));
    }
  }
  const out = [], L = [0]; for (let k = 1; k < raw.length; k++) L.push(L[k - 1] + Math.hypot(raw[k][0] - raw[k - 1][0], raw[k][1] - raw[k - 1][1]));
  const all = L[L.length - 1], N = Math.round(all / (step * 200)); let k = 1;
  for (let j = 0; j <= N; j++) { const l = all * j / N; while (k < L.length - 1 && L[k] < l) k++; const f = (l - L[k - 1]) / (L[k] - L[k - 1] || 1); out.push([(lerp(raw[k - 1][0], raw[k][0], f) - 100) / 200, (lerp(raw[k - 1][1], raw[k][1], f) - 100) / 200]); }
  /* A hand does not turn a corner in no time at all. */
  for (let r = 0; r < 2; r++) for (let j = 1, a = out[0]; j < N; j++) { const p = out[j], q = out[j + 1]; out[j] = [(a[0] + 2 * p[0] + q[0]) / 4, (a[1] + 2 * p[1] + q[1]) / 4]; a = p; }
  return out;
}

/* In the order it finds them. The words for each are in the markup, by these names.
   `face: -1` is the other way round, so that it starts on the side he is. */
export const MIND = [
  { id: 'curious',  draw: telescope },
  { id: 'learning', draw: book, face: -1 },
  { id: 'ideas',    draw: quill },
  { id: 'own',      draw: diadem }
];
