/* Events for GoatCounter (count.js is loaded in the head of every page).
   Page views are counted by count.js itself; this file adds the things a page
   view cannot say: what a visitor clicked, and how far they got.

   No cookies, nothing typed by the visitor, no page content: an event is a
   short name, sometimes followed by the page it happened on. Each name is sent
   at most once per page view, so a visitor who hovers ten times counts once. */
(() => {
  const sent = new Set(), page = location.pathname.replace(/index\.html$/, '');
  function track(name) {
    if (sent.has(name)) return; sent.add(name);
    const go = () => { try { window.goatcounter.count({ path: name, title: name, event: true }); } catch (e) {} };
    if (window.goatcounter && window.goatcounter.count) go();
    else addEventListener('load', () => setTimeout(go, 300), { once: true });   // count.js is async
  }
  window.sxTrack = track;
  const $ = s => document.querySelector(s);
  const on = (el, types, fn) => el && types.split(' ').forEach(t => el.addEventListener(t, fn, { passive: true }));

  /* ---- clicks, by delegation ---- */
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a, button');
    if (!a) return;
    const href = a.getAttribute('href') || '';
    if (/Resume-Print\.pdf/i.test(href)) return track('resume-download-print');
    if (/Resume\.pdf/i.test(href)) return track('resume-download');
    if (a.id === 'cta') return track('hero-lets-dive-in');
    if (a.id === 'sx-to-work') return track('hero-go-to-work');
    if (a.matches('[data-nda-ask], [data-nda-mailto]')) return track('nda-request-access');
    if (a.matches('[data-nda]')) return track('case-open: ' + a.getAttribute('data-nda'));
    if (a.matches('.back')) return track('back-button: ' + page);
    if (/^mailto:/i.test(href)) return track('contact-email');
    if (/^https?:/i.test(href) && a.hostname && a.hostname !== location.hostname)
      return track('outbound: ' + a.hostname.replace(/^www\./, ''));
    /* a card or link that opens a case study, named by where it goes */
    if (a.tagName === 'A' && a.hostname === location.hostname && !a.closest('.nav, .sx-nav')) {
      const to = a.pathname.replace(/index\.html$/, '');
      if (to.indexOf('/work/') === 0 && to !== page)
        return track((a.matches('.sc, .ag-card, .sx-feat-view, .cc-card-in') ? 'card-click: ' : 'link-click: ') + to.slice(6).replace(/\/$/, ''));
    }
  }, true);

  /* ---- the mascots: hover, focus or tap ---- */
  on($('#sx-mv-mascot'), 'pointerenter focus click', () => track('mascot-dance'));
  on($('#sx-mascot'), 'pointerenter click', () => track('hero-mascot-hover'));

  /* ---- the NDA gate: opened, wrong password, unlocked ---- */
  const gate = $('#sx-nda');
  if (gate && 'MutationObserver' in window) new MutationObserver(() => {
    const s = gate.getAttribute('data-state');
    if (s === 'ok') track('nda-unlocked');
    else if (s === 'bad') track('nda-wrong-password');
  }).observe(gate, { attributes: true, attributeFilter: ['data-state'] });

  /* ---- how far down the page: half way, and the end ---- */
  let ticking = false;
  function depth() {
    ticking = false;
    const d = document.documentElement, max = d.scrollHeight - innerHeight;
    if (max < 200) return;
    const k = scrollY / max;
    if (k >= .25) track('scroll-25: ' + page);
    if (k >= .5) track('scroll-half: ' + page);
    if (k >= .75) track('scroll-75: ' + page);
    if (k >= .97) track('scroll-end: ' + page);
  }
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(depth); } }, { passive: true });

  /* ---- Things That Move: the strip, and the films in the viewer ----
     Only films a visitor opens count. The short muted loops that play by
     themselves inside the case studies are decoration and are left out.
     Media events do not bubble, so these listen on the way down. */
  on($('#sx-reel'), 'pointerdown', () => track('motion-strip-touch'));
  const film = v => {
    const file = (v.currentSrc || v.src || '').split('/').pop().split('?')[0];
    const plate = file && document.querySelector('.sx-cel-plate[data-video$="' + file + '"]');
    return (plate && plate.getAttribute('data-title')) || file.replace(/\.\w+$/, '');
  };
  const viewer = e => e.target && e.target.matches && e.target.matches('video[controls]') ? e.target : null;
  document.addEventListener('play', e => { const v = viewer(e); if (v) track('video-play: ' + film(v)); }, true);
  document.addEventListener('timeupdate', e => {
    const v = viewer(e); if (!v || !v.duration) return;
    const k = v.currentTime / v.duration;
    if (k >= .5) track('video-half: ' + film(v));
    if (k >= .9) track('video-watched: ' + film(v));
  }, true);

  /* ---- stayed a minute, with the tab actually in view ---- */
  let secs = 0;
  const t = setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    if (++secs >= 60) { track('stayed-1-min: ' + page); clearInterval(t); }
  }, 1000);
})();
