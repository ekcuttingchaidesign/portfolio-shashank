/* The CrazyGames section: reading a day across its charts, and its entrance.
   Everything is drawn in the page already. Without this file, without Motion, or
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
