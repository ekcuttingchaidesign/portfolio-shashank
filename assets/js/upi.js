/* The UPI motion case study (/work/upi-motion/): reveal, and the live phones.
   Everything here is an extra. Without it every block is visible and each
   phone shows the recipient's screen at rest. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasIO = 'IntersectionObserver' in window;

  /* Each block rises once as it enters. */
  const els = document.querySelectorAll('[data-r]');
  if (!hasIO) els.forEach(e => e.classList.add('in'));
  else {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -8% 0px' });
    els.forEach(e => io.observe(e));
  }

  /* The four rule diagrams move only while their row is on screen. */
  const rules = document.querySelector('.rules');
  if (rules && hasIO && !reduce) {
    new IntersectionObserver(es => es.forEach(e => rules.classList.toggle('live', e.isIntersecting)),
      { rootMargin: '0px 0px -10% 0px' }).observe(rules);
  }

  /* ------------------------------------------------------------------------
     The phones.
     ------------------------------------------------------------------------
     Each .ph[data-pay] plays the delivered progress file the way the build
     is told to: INTRO once, then LOOP until the bank answers. The markers are
     read from the file itself, so a re-export with new frame numbers still
     plays correctly.

       data-pay="loop"  plays and loops, nothing else.
       data-pay="tap"   the hero: the Bank responds button fires the takeover
                        on whatever frame is showing.
       data-pay="auto"  the handoff preview: answers by itself, on repeat.

     The takeover (flood, full green, contract, tick, hold) is CSS on
     .is-paid, 1.9 s. The progress film is stopped at FULL_GREEN, 0.4 s in,
     which is rule 02 of the handoff.
     ---------------------------------------------------------------------- */
  const phones = [...document.querySelectorAll('.ph[data-pay]')];
  if (!phones.length || !window.lottie || !hasIO) return;

  const SRC = new URL('../../public/lottie/airtel-upi-payment-progress.json', document.currentScript.src).href;
  const TAKEOVER = 1900, FULL_GREEN = 400, HOLD = 1500, FADE = 450, AUTO_WAIT = 1700;

  let file;
  const load = () => file || (file = fetch(SRC).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); }));

  const setup = (el, text) => {
    const data = JSON.parse(text);          // lottie-web mutates what it is given: one copy each
    const mark = name => (data.markers || []).find(m => m.cm === name);
    const loop = mark('LOOP');
    const from = loop ? loop.tm : 0, to = loop ? loop.tm + loop.dr : data.op;
    const an = lottie.loadAnimation({
      container: el.querySelector('.ph-film'), renderer: 'svg', loop: true, autoplay: false,
      animationData: data, rendererSettings: { preserveAspectRatio: 'xMidYMid slice' },
    });
    const mode = el.dataset.pay;
    const btn = mode === 'tap' ? document.querySelector('[data-respond]') : null;
    const label = btn && btn.textContent;
    let seen = false, paid = false, timers = [];
    const later = (fn, ms) => timers.push(setTimeout(fn, ms));
    const clear = () => { timers.forEach(clearTimeout); timers = []; };

    const start = () => {
      if (reduce) { an.goToAndStop(from + 58, true); return; }
      an.playSegments([[0, to], [from, to]], true);
      if (mode === 'auto') later(pay, AUTO_WAIT);
    };
    const rest = () => {
      clear(); paid = false;
      el.classList.remove('is-paid', 'is-out');
      if (btn) { btn.disabled = false; btn.textContent = label; }
    };
    function pay() {
      if (paid) return;
      paid = true;
      el.classList.add('is-paid');
      if (btn) { btn.disabled = true; btn.textContent = 'Paid in 1.9 s'; }
      later(() => an.pause(), reduce ? 0 : FULL_GREEN);
      later(() => el.classList.add('is-out'), TAKEOVER + HOLD);
      later(() => { rest(); if (seen) start(); }, TAKEOVER + HOLD + FADE);
    }
    if (btn) btn.addEventListener('click', pay);

    /* Play while on screen, rest while not. */
    new IntersectionObserver(es => es.forEach(e => {
      seen = e.isIntersecting;
      if (seen) { if (!paid) start(); }
      else { rest(); an.pause(); }
    }), { threshold: .2 }).observe(el);
  };

  /* Fetch the film when the first phone is a screen away, then build each
     phone as it gets close. */
  const near = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    near.unobserve(e.target);
    load().then(text => setup(e.target, text)).catch(() => {});
  }), { rootMargin: '100% 0px' });
  phones.forEach(p => near.observe(p));
})();
