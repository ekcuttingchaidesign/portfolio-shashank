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

  /* ---- photographs and memes, by what the viewer is showing ----
     Named off the viewer's image rather than the thumbnail's click, so paging
     with the arrows counts too. */
  const lbImg = $('.lw-lb-img');
  if (lbImg && 'MutationObserver' in window) new MutationObserver(() => {
    const m = /\/(photography|memes)\/[a-z]+_(\d+)/.exec(lbImg.getAttribute('src') || '');
    if (m) track((m[1] === 'memes' ? 'meme-open: ' : 'photo-open: ') + m[2]);
  }).observe(lbImg, { attributes: true, attributeFilter: ['src'] });

  /* ---- things going wrong ----
     A script error, a file that failed to arrive, and a page that took too
     long. A page that never loads at all cannot report itself: this file is
     part of that page. Capped, so one broken loop cannot flood the counter. */
  let errs = 0;
  const oops = name => { if (errs < 5) { errs++; track(name); } };
  const base = u => String(u || '').split('?')[0].split('/').pop() || 'inline';
  addEventListener('error', e => {
    const t = e.target;
    if (t && t !== window && t.tagName) {                    // an image, film, script or stylesheet
      if (/gc\.zgo\.at|goatcounter/.test(t.src || t.href || '')) return;
      return oops('load-failed: ' + base(t.currentSrc || t.src || t.href) + ' on ' + page);
    }
    if (!e.filename) return oops('js-error: outside the site, on ' + page);   // an extension, usually
    oops('js-error: ' + base(e.filename) + ':' + (e.lineno || 0) + ' on ' + page);
  }, true);
  addEventListener('unhandledrejection', e => {
    const n = e.reason && e.reason.name;
    if (n === 'AbortError' || n === 'NotAllowedError') return;   // a film the browser would not autoplay
    oops('js-error: promise ' + (n || 'rejected') + ' on ' + page);
  });
  addEventListener('load', () => setTimeout(() => {
    const nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    const ms = nav ? nav.loadEventEnd : 0;
    if (ms > 15000) track('slow-load-15s: ' + page);
    else if (ms > 8000) track('slow-load-8s: ' + page);
  }, 0));

  /* ---- stayed a minute, with the tab actually in view ---- */
  let secs = 0;
  const t = setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    if (++secs >= 60) { track('stayed-1-min: ' + page); clearInterval(t); }
  }, 1000);
})();
