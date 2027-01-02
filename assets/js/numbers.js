/* The two sets of numbers, CrazyGames and the own link: reading a day or a week
   off the charts, and their entrances. Everything is drawn in the page already. Without this file, without Motion, or
   with reduced motion, it simply stands there finished. */
(() => {
  const root = document.querySelector('.cg');
  if (!root) return;
  const $ = (s, el = root) => el.querySelector(s), $$ = (s, el = root) => [...el.querySelectorAll(s)];

  /* ---------- one day, read in every chart ---------- */
  const rows = $$('.cg-table tbody tr').map(tr => [...tr.cells].map(c => c.textContent.trim()));
  const cols = $('.cg-cols'), bars = $$('.cg-col'), out = $('.cg-out');
  const read = { time: r => r[3], conv: r => r[4], ret: r => r[5], vote: r => `${r[6]} up, ${r[7]} down` };
  const charts = $$('.cg-day').map(el => {
    const plot = $('.cg-plot', el), pin = document.createElement('span'), v = $('[data-v]', el), d = $('[data-d]', el);
    pin.className = 'cg-pin'; pin.setAttribute('aria-hidden', 'true'); plot.append(pin);
    const ys = $$('polyline', el).reverse().flatMap((l, i) => l.getAttribute('points').split(' ').slice(i).map(p => +p.split(',')[1]));
    return { plot, pin, v, d, ys, key: el.dataset.key, all: v.textContent };
  });
  let day = -1;
  const show = i => {
    if (i === day) return;
    day = i;
    const on = i >= 0, r = rows[i];
    root.classList.toggle('is-day', on);
    cols.classList.toggle('is-on', on && i < bars.length);
    bars.forEach((b, n) => b.classList.toggle('on', n === i));
    out.textContent = on && i < bars.length ? `${r[0]}: ${r[1]} players, ${r[2]} plays` : '';
    charts.forEach(c => {
      c.v.textContent = on ? read[c.key](r) : c.all;
      c.d.textContent = on ? `, ${r[0]}` : '';
      if (!on) return;
      c.pin.style.setProperty('--x', (c.key === 'vote' ? (i + .5) / 11 : i / 10) * 100 + '%');
      if (c.ys.length) c.pin.style.setProperty('--y', c.ys[i] + '%');
    });
  };
  const at = (el, e, n, ends) => {
    const b = el.getBoundingClientRect(), pad = parseFloat(getComputedStyle(el).paddingLeft);
    const x = Math.min(Math.max((e.clientX - b.left - pad) / (b.width - pad), 0), 1);
    return ends ? Math.round(x * (n - 1)) : Math.min(Math.floor(x * n), n - 1);
  };
  const watch = (el, n, ends) => {
    ['pointerdown', 'pointermove'].forEach(k => el.addEventListener(k, e => show(at(el, e, n, ends))));
    // a finger lifting is not a pointer leaving: the day it picked stays
    el.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') show(-1); });
  };
  watch(cols, bars.length, false);
  charts.forEach(c => watch(c.plot, 11, c.key !== 'vote'));
  cols.addEventListener('keydown', e => {
    const to = { ArrowLeft: Math.max(day - 1, 0), ArrowRight: Math.min(day + 1, bars.length - 1), Home: 0, End: bars.length - 1, Escape: -1 }[e.key];
    if (to === undefined) return;
    e.preventDefault(); show(to);
  });
  cols.addEventListener('blur', () => show(-1));
  document.addEventListener('pointerdown', e => { if (!e.target.closest('.cg-cols, .cg-plot')) show(-1); });

  /* ---------- the entrance ----------
     The total is the days added up, so it counts as the columns rise. */
  const M = window.Motion;
  if (!M || !M.inView || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const ease = [.22, 1, .36, 1], spring = { type: 'spring', visualDuration: .55, bounce: .18 };
  // hides a set now and plays it once its block is properly on screen
  const enter = (block, els, from, to, opts, also) => {
    if (!block || !els.length) return;
    els.forEach(el => Object.assign(el.style, from));
    M.inView(block, () => { M.animate(els, to, opts); if (also) also(); }, { amount: .35 });
  };
  const total = $('[data-count]'), sum = +total.dataset.count, full = total.textContent;
  enter($('.cg-hero'), bars.flatMap(b => $$('i', b)), { transform: 'scaleY(0)' }, { transform: ['scaleY(0)', 'scaleY(1)'] },
    { ...spring, delay: M.stagger(.055) }, () => {
      total.setAttribute('aria-label', full);
      M.animate(0, sum, { duration: 1.6, ease: [.45, .1, .5, 1], onUpdate: n => { total.textContent = Math.round(n).toLocaleString('en-US'); }, onComplete: () => { total.textContent = full; } });
    });
  enter($('.stay'), $$('.stay i'), { transform: 'scaleX(0)' }, { transform: ['scaleX(0)', 'scaleX(1)'] }, { duration: .8, ease, delay: M.stagger(.07) });
  enter($('.cg-four'), $$('.cg-plot svg'), { clipPath: 'inset(-8px 100% -8px -8px)' }, { clipPath: ['inset(-8px 100% -8px -8px)', 'inset(-8px -8px -8px -8px)'] }, { duration: 1.1, ease: [.5, 0, .2, 1], delay: M.stagger(.1) });
  enter($('.cg-four'), $$('.cg-votes > i'), { transformOrigin: '50% 100%', transform: 'scaleY(0)' }, { transform: ['scaleY(0)', 'scaleY(1)'] }, { ...spring, delay: M.stagger(.04, { startDelay: .3 }) });
  $$('.balls').forEach((b, n) => enter(b, $$('i:not(.un):not(.need)', b), { transform: 'scale(0)' }, { transform: ['scale(0)', 'scale(1)'] }, { type: 'spring', visualDuration: .3, bounce: .35, delay: M.stagger(.05, { startDelay: n * .12 }) }));
})();

(() => {
  const root = document.querySelector('.own');
  if (!root) return;
  const $ = (s, el = root) => el.querySelector(s), $$ = (s, el = root) => [...el.querySelectorAll(s)];

  /* ---------- a part of the crowd, picked from its seats or its name ---------- */
  const crowd = $('.own-crowd');
  const pick = e => { const g = e.target.closest('[data-b]'); g ? crowd.dataset.on = g.dataset.b : delete crowd.dataset.on; };
  crowd.addEventListener('pointerover', pick);
  crowd.addEventListener('pointerdown', pick);
  crowd.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') delete crowd.dataset.on; });

  /* ---------- one week on the climb ---------- */
  const card = $('.own-climb'), plot = $('.own-plot'), out = $('.own-out'), pin = document.createElement('span');
  const weeks = $$('tbody tr', card).map(tr => [...tr.cells].map(c => c.textContent));
  const pts = $('polyline', plot).getAttribute('points').split(' ').map(p => p.split(',').map(Number));
  pin.className = 'own-pin'; pin.setAttribute('aria-hidden', 'true'); plot.append(pin);
  let week = -1;
  const show = i => {
    if (i === week) return;
    week = i; card.classList.toggle('is-on', i >= 0);
    out.textContent = i < 0 ? '' : `Week of ${weeks[i][0]}: ${weeks[i][1]} new, ${weeks[i][2]} in total`;
    if (i >= 0) { pin.style.setProperty('--x', pts[i + 1][0] + '%'); pin.style.setProperty('--y', pts[i + 1][1] + '%'); }
  };
  const at = e => {
    const b = plot.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * 100;
    return pts.slice(1).reduce((best, p, i, a) => Math.abs(p[0] - x) < Math.abs(a[best][0] - x) ? i : best, 0);
  };
  ['pointerdown', 'pointermove'].forEach(k => plot.addEventListener(k, e => show(at(e))));
  plot.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') show(-1); });
  plot.addEventListener('blur', () => show(-1));
  plot.addEventListener('keydown', e => {
    const to = { ArrowLeft: Math.max(week - 1, 0), ArrowRight: Math.min(week + 1, weeks.length - 1), Home: 0, End: weeks.length - 1, Escape: -1 }[e.key];
    if (to === undefined) return;
    e.preventDefault(); show(to);
  });
  document.addEventListener('pointerdown', e => {
    if (!e.target.closest('.own-plot')) show(-1);
    if (!e.target.closest('.own-crowd')) delete crowd.dataset.on;
  });

  /* ---------- the entrances: each number counts what is being drawn ---------- */
  const M = window.Motion;
  if (!M || !M.inView || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const rise = { type: 'spring', visualDuration: .3, bounce: .3 };
  const counted = (el, to) => { const full = el.textContent; el.setAttribute('aria-label', full); return n => { el.textContent = n >= to ? full : Math.round(n); }; };
  // the stand fills seat by seat, and the number keeps to the seats that are lit
  const seats = $$('.own-stand rect'), many = $('.own-mid [data-n]'), share = counted(many, 47);
  seats.forEach(el => { el.style.opacity = 0; });
  M.inView($('.own-stand'), () => {
    M.animate(seats, { opacity: [0, 1], scale: [.4, 1] }, { ...rise, delay: M.stagger(.016) });
    M.animate(0, 47, { duration: 47 * .016, ease: 'linear', onUpdate: share, onComplete: () => share(47) });
  }, { amount: .3 });

  // the devices grow to their size from the line they stand on, biggest first; the two phones bring the number to 66, then 95
  const phones = counted($('.own-dev [data-n]'), 95), kit = [['.dv-ip', 0, 66], ['.dv-an', 66, 95], ['.dv-pc']];
  kit.forEach(([d]) => { $(d).style.opacity = 0; });
  M.inView($('.own-scene'), () => kit.forEach(([d, from, to], i) => {
    M.animate($(d), { opacity: [0, 1], scale: [.45, 1] }, { type: 'spring', visualDuration: .5, bounce: .22, delay: i * .28 });
    if (to) M.animate(from, to, { duration: .28, delay: i * .28, ease: 'linear', onUpdate: n => { if (n > from) phones(n); }, onComplete: () => phones(to) });
  }), { amount: .3 });

  // the total is the height of the line where it has got to
  const svg = $('svg', plot), end = $('.own-end'), tags = $$('.own-tag'), total = $('.own-climb [data-n]'), set = counted(total, 622);
  const sums = [0, ...weeks.map(w => +w[2])];
  const draw = x => {
    svg.style.clipPath = x >= 100 ? '' : `inset(-10px ${100 - x}% -10px -10px)`;
    const i = Math.max(pts.findIndex(p => p[0] >= x), 1), [a, b] = [pts[i - 1][0], pts[i][0]];
    set(x >= 100 ? 622 : sums[i - 1] + (sums[i] - sums[i - 1]) * (x - a) / (b - a));
    tags.forEach(t => { t.style.opacity = x >= parseFloat(t.style.left) ? '' : 0; });
    end.style.opacity = x >= 100 ? '' : 0;
  };
  draw(0); total.textContent = '622';
  M.inView(plot, () => { M.animate(0, 100, { duration: 1.9, ease: [.4, 0, .3, 1], onUpdate: draw, onComplete: () => draw(100) }); }, { amount: .4 });
})();
