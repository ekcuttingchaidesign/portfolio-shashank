/* /work/airtel-gaming/coins/ — the three rebuilt interactions.
   1. Home: coins stack on an overlay, then fly into the balance pill.
   2. Earn: the daily claim bar and the daily watch goals.
   3. Redeem: the slot machine.
   The original motion files are gone; these are rebuilt from the designs. */
(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = ms => new Promise(r => setTimeout(r, calm ? Math.min(ms, 60) : ms));
  const fmt = n => n.toLocaleString('en-IN');
  const STAR = 'M20 9.5c1 5.6 3.9 8.5 9.5 9.5-5.6 1-8.5 3.9-9.5 9.5-1-5.6-3.9-8.5-9.5-9.5 5.6-1 8.5-3.9 9.5-9.5z';
  /* the app's coin: tilted, with a dark star (used inline, next to numbers) */
  const COIN = `<svg viewBox="0 0 40 40" aria-hidden="true"><g transform="rotate(40 20 20)"><ellipse cx="20" cy="22.6" rx="18" ry="12.4" fill="#C8860A"/><ellipse cx="20" cy="19" rx="18" ry="12.4" fill="#F8C936"/><ellipse cx="20" cy="19" rx="14.2" ry="9.4" fill="#F2B21F" stroke="#FFE58A" stroke-width=".9"/><path d="${STAR}" transform="translate(20 19) scale(.95 .64) translate(-20 -19)" fill="#B06C00"/></g></svg>`;
  /* the same coin seen from the front (for coins in flight) and lying flat (for the stack) */
  const FLAT = `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="#C8860A"/><circle cx="20" cy="19" r="18" fill="#F8C936"/><circle cx="20" cy="19" r="13.6" fill="#F2B21F" stroke="#FFE58A" stroke-width=".9"/><path d="${STAR}" fill="#B06C00"/></svg>`;
  const LYING = `<svg viewBox="0 0 130 76" aria-hidden="true"><path d="M2 32v12a63 30 0 0 0 126 0V32z" fill="#C08209" stroke="#8F5E04" stroke-width="1.5"/><ellipse cx="65" cy="32" rx="63" ry="30" fill="#F8C936"/><ellipse cx="65" cy="32" rx="49" ry="22" fill="#F2B21F" stroke="#FFE58A" stroke-width="2"/><path d="${STAR}" transform="translate(65 32) scale(3.1 1.45) translate(-20 -19)" fill="#B06C00"/></svg>`;

  /* count a number up or down inside an element */
  function tick(el, from, to, ms = 600) {
    if (calm) { el.textContent = fmt(to); return Promise.resolve(); }
    return new Promise(done => {
      const t0 = performance.now();
      (function step(t) {
        const k = Math.min(1, (t - t0) / ms);
        el.textContent = fmt(Math.round(from + (to - from) * k));
        k < 1 ? requestAnimationFrame(step) : done();
      })(t0);
    });
  }

  /* fly n coins from one element to another inside `stage` */
  async function fly(stage, from, to, n = 6, onLand) {
    const s = stage.getBoundingClientRect(), a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
    const size = Math.max(14, s.width * .075);
    const x0 = a.left + a.width / 2 - s.left, y0 = a.top + a.height / 2 - s.top;
    const x1 = b.left + b.width * .3 - s.left, y1 = b.top + b.height / 2 - s.top;
    const jobs = [];
    for (let i = 0; i < n; i++) {
      const c = document.createElement('i');
      c.className = 'agc-fly'; c.innerHTML = FLAT;
      c.style.cssText = `width:${size}px;height:${size}px;left:${x0 - size / 2}px;top:${y0 - size / 2}px`;
      stage.appendChild(c);
      const dx = x1 - x0, dy = y1 - y0, bend = (i % 2 ? 1 : -1) * (18 + i * 5);
      const an = c.animate([
        { transform: 'translate(0,0) scale(1)', opacity: 1 },
        { transform: `translate(${dx * .45 + bend}px,${dy * .35 - 26}px) scale(1.15)`, opacity: 1, offset: .45 },
        { transform: `translate(${dx}px,${dy}px) scale(.45)`, opacity: .9 }
      ], { duration: calm ? 1 : 620, delay: calm ? 0 : i * 80, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' });
      jobs.push(an.finished.then(() => {
        c.remove();
        to.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.14)' }, { transform: 'scale(1)' }], { duration: 180 });
        onLand && onLand(i);
      }));
    }
    await Promise.all(jobs);
  }

  /* the demos play on their own, in a loop, and only while they are on screen.
     gate(el) returns a function; awaiting it waits until el is visible. */
  function gate(el) {
    if (!('IntersectionObserver' in window)) return () => Promise.resolve();
    let vis = false, waiting = [];
    new IntersectionObserver(es => es.forEach(e => { vis = e.isIntersecting; if (vis) { waiting.forEach(r => r()); waiting = []; } }), { threshold: .35 }).observe(el);
    return () => vis ? Promise.resolve() : new Promise(r => waiting.push(r));
  }
  const press = async b => { b.classList.add('press'); await wait(170); b.classList.remove('press'); };

  /* ---------- 1. home: coins fall, stack, then go into the pill ----------
     Follows the coin collection I built for Airtel coins in the Airtel Thanks app:
     free fall from above, a stack that takes each hit, then a transfer into the pill.
     All positions are on the 360 x 800 screen and scaled to the stage. */
  document.querySelectorAll('[data-agc="home"]').forEach(root => {
    const stage = root.querySelector('.agc-ph'), veil = root.querySelector('.agc-veil'), reward = root.querySelector('.agc-reward');
    const stackEl = root.querySelector('.agc-stack'), fx = root.querySelector('.agc-fx'), top = root.querySelector('.agc-top');
    const pill = root.querySelector('.agc-pill'), count = pill.querySelector('b'), tag = root.querySelector('.agc-claimtag'), seen = gate(root);
    const N = 16, WIN = 100, BOTTOM = 500, STEP = 6.7, COIN_H = 72;
    const FALL_GAP = 45, FALL = 480, OUT_GAP = 40, OUT = 560;
    const rand = (a, b) => a + Math.random() * (b - a);
    const jit = Array.from({ length: N }, () => rand(-3, 3));
    const stackY = i => BOTTOM - i * STEP - COIN_H / 2;
    let timers = [], busy = false;
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));

    /* one coin in flight. x and y have their own easing, so the path can curve */
    function flyer(size, from, to, o) {
      const u = stage.clientWidth / 360;
      const el = document.createElement('i'), y = document.createElement('i');
      el.className = 'agc-flyer'; y.innerHTML = FLAT;
      el.style.cssText = `width:${size * u}px;height:${size * u}px;left:${(from.x - size / 2) * u}px;top:${(from.y - size / 2) * u}px`;
      el.appendChild(y); fx.appendChild(el);
      el.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${(to.x - from.x) * u}px)` }], { duration: o.dur, easing: o.easeX, fill: 'forwards' });
      y.animate([{ transform: 'translateY(0)' }, { transform: `translateY(${(to.y - from.y) * u}px)` }], { duration: o.dur, easing: o.easeY, fill: 'forwards' });
      y.firstChild.animate(o.frames, { duration: o.dur, easing: o.ease || 'cubic-bezier(.4,0,.5,1)', fill: 'forwards' })
        .finished.then(() => { el.remove(); o.onLand && o.onLand(); }, () => {});
    }

    function land(i) {                                   // a coin joins the stack
      const c = document.createElement('i'), j = jit[i] / 10;
      c.className = 'sc'; c.dataset.i = i; c.innerHTML = LYING;
      c.style.cssText = `bottom:${i * STEP / 10}em;transform:translateX(${j}em)`;
      stackEl.appendChild(c);
      c.animate([
        { transform: `translateX(${j}em) translateY(-1.5em) scale(.93,1.2)` },
        { transform: `translateX(${j}em) translateY(0) scale(1.15,.68)`, offset: .3 },
        { transform: `translateX(${j}em) translateY(-.7em) scale(.97,1.09)`, offset: .62 },
        { transform: `translateX(${j}em) translateY(0) scale(1)` }
      ], { duration: 310, easing: 'cubic-bezier(.3,1,.4,1)' });
      stackEl.getAnimations().forEach(a => a.cancel());     // the stack below takes the hit
      stackEl.animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(.945)', offset: .3 }, { transform: 'scaleY(1)' }], { duration: 240, easing: 'cubic-bezier(.3,1.1,.4,1)' });
      const f = document.createElement('span');
      f.className = 'agc-impact'; f.style.bottom = (i * STEP / 10 + 2.3) + 'em';
      stackEl.appendChild(f);
      f.animate([{ transform: 'translateX(-50%) scale(.45)', opacity: .9 }, { transform: 'translateX(-50%) scale(1.4)', opacity: 0 }],
        { duration: 340, easing: 'cubic-bezier(.15,.8,.3,1)' }).finished.then(() => f.remove(), () => {});
    }

    function collect() {                                 // free fall: steady drift, faster and faster down
      const y0 = -70, far = stackY(0) - y0;
      for (let i = 0; i < N; i++) at(i * FALL_GAP + rand(-14, 14), () => {
        const to = { x: 180 + jit[i], y: stackY(i) }, from = { x: to.x + rand(-75, 75), y: y0 };
        const d = Math.random() < .5 ? 1 : -1;
        flyer(44, from, to, {
          dur: FALL * Math.sqrt((to.y - y0) / far), easeX: 'linear', easeY: 'cubic-bezier(.55,.085,.68,.53)', ease: 'linear',
          frames: [
            { transform: 'scale(1,1) rotate(0deg)' },
            { transform: `scale(.18,1) rotate(${d * 7}deg)`, offset: .2 },
            { transform: `scale(.96,1) rotate(${d * -5}deg)`, offset: .4 },
            { transform: `scale(.22,1) rotate(${d * 6}deg)`, offset: .6 },
            { transform: 'scale(1,.86) rotate(0deg)', offset: .82 },
            { transform: 'scale(1,.58) rotate(0deg)' }
          ],
          onLand: () => land(i)
        });
      });
    }

    function transfer() {                                // the stack empties from the top into the pill
      const s = stage.getBoundingClientRect(), p = pill.getBoundingClientRect(), u = s.width / 360;
      const to = { x: (p.left + p.height / 2 - s.left) / u, y: (p.top + p.height / 2 - s.top) / u };
      for (let n = 0; n < N; n++) at(n * OUT_GAP, () => {
        const i = N - 1 - n, c = stackEl.querySelector(`.sc[data-i="${i}"]`), spin = rand(-30, 30);
        if (c) c.remove();
        flyer(42, { x: 180 + jit[i], y: stackY(i) }, to, {
          dur: OUT, easeX: 'cubic-bezier(.5,.05,.35,1)', easeY: 'cubic-bezier(.55,0,.8,.42)',
          frames: [
            { transform: 'scale(1,.58) rotate(0deg)', opacity: 1 },
            { transform: `scale(.86) rotate(${spin}deg)`, offset: .32, opacity: 1 },
            { transform: `scale(.3) rotate(${spin * 1.6}deg)`, opacity: .85 }
          ],
          onLand: () => { pill.classList.remove('bump'); void pill.offsetWidth; pill.classList.add('bump'); }
        });
      });
      const t0 = performance.now(), dur = (N - 1) * OUT_GAP + OUT;
      (function step(t) {
        const k = Math.min(1, (t - t0) / dur);
        count.textContent = Math.round(WIN * (1 - Math.pow(1 - k, 2.2)));
        if (k < 1 && busy) requestAnimationFrame(step);
      })(t0);
    }

    function reset() {
      timers.forEach(clearTimeout); timers = [];
      fx.innerHTML = ''; stackEl.innerHTML = '';
      veil.classList.remove('on'); reward.classList.remove('glow', 'show'); top.classList.remove('lift'); pill.classList.remove('bump');
      count.textContent = '0'; tag.hidden = false;
    }
    function play() {
      if (busy) return;
      reset(); busy = true;
      if (calm) { count.textContent = WIN; tag.hidden = true; return; }
      at(450, () => { veil.classList.add('on'); reward.classList.add('glow'); });
      const fall = 700, fallEnd = fall + (N - 1) * FALL_GAP + FALL;
      at(fall, collect);
      at(fallEnd - 140, () => reward.classList.add('show'));
      const out = fallEnd + 620, outEnd = out + (N - 1) * OUT_GAP + OUT;
      at(out - 170, () => top.classList.add('lift'));    // the pill comes above the overlay to take the coins
      at(out, transfer);
      at(out + 260, () => reward.classList.remove('glow'));
      at(outEnd + 50, () => { count.textContent = WIN; tag.hidden = true; veil.classList.remove('on'); reward.classList.remove('show'); });
      at(outEnd + 420, () => top.classList.remove('lift'));
      at(outEnd + 2400, async () => { busy = false; await seen(); play(); });   // hold on the result, then play again
    }
    seen().then(play);
  });

  /* ---------- 2. earn: claim bar and watch goals ---------- */
  document.querySelectorAll('[data-agc="earn"]').forEach(root => {
    const stage = root.querySelector('.agc-ph'), bal = root.querySelector('.agc-bal b'), balBox = root.querySelector('.agc-bal');
    const bar = root.querySelector('.agc-claim'), fill = bar.querySelector('.agc-fill'), day = bar.querySelector('.agc-day');
    const claim = root.querySelector('[data-claim]'), claimNote = root.querySelector('.agc-claim-note');
    const goals = root.querySelector('.agc-goals'), gfill = goals.querySelector('.agc-gfill'), stops = [...goals.querySelectorAll('.agc-stop')];
    const go = root.querySelector('[data-go]'), mins = root.querySelector('.agc-mins'), seen = gate(root);
    let balance = 10000;
    const add = async (from, n) => { const was = balance; balance += n; await fly(stage, from, balBox, Math.min(8, Math.max(3, n / 25))); await tick(bal, was, balance, 400); };

    function start() {
      balance = 10000; bal.textContent = fmt(balance);
      bar.classList.remove('done'); fill.style.width = '0%'; day.textContent = 'Day 1';
      claim.disabled = true; claim.textContent = 'Claim'; claimNote.textContent = 'Claim coins for 30 days continuously.';
      gfill.style.width = '0%'; stops.forEach(s => s.classList.remove('hit')); go.disabled = false; go.textContent = 'Go'; mins.textContent = 'Watched 0 mins today';
      requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.width = '100%'; }));
    }
    async function doClaim() {
      claim.disabled = false; await press(claim);
      claim.disabled = true; claim.textContent = 'Claimed';
      await add(bar.querySelector('.agc-prize'), 100);
      bar.classList.add('done'); fill.style.width = '0%'; day.textContent = 'Day 2';
      claimNote.textContent = 'Day 1 claimed. Come back tomorrow for Day 2.';
    }
    async function doGo() {
      await press(go); go.disabled = true; go.textContent = 'Watching';
      const marks = [{ m: 10, at: 17, c: 50 }, { m: 30, at: 50, c: 100 }, { m: 60, at: 100, c: 200 }];
      let m = 0;
      for (let k = 0; k < marks.length; k++) {
        const g = marks[k], dur = calm ? 1 : 1100;
        gfill.style.transitionDuration = dur + 'ms'; gfill.style.width = g.at + '%';
        const from = m; m = g.m;
        const t0 = performance.now();
        await new Promise(done => (function step(t) { const q = Math.min(1, (t - t0) / dur); mins.textContent = `Watched ${Math.round(from + (g.m - from) * q)} mins today`; q < 1 ? requestAnimationFrame(step) : done(); })(t0));
        stops[k].classList.add('hit');
        await add(stops[k], g.c);
      }
      go.textContent = 'Done';
    }
    (async () => {
      do {
        await seen(); start();
        await wait(1700); await doClaim();
        await wait(900); await doGo();
        await wait(2600);
      } while (!calm);
    })();
  });

  /* ---------- 3. redeem: the slot machine ---------- */
  document.querySelectorAll('[data-agc="slot"]').forEach(root => {
    const base = root.dataset.img, ICONS = ['seven', 'cherry', 'spade', 'coin', 'diamond'];
    const stage = root.querySelector('.agc-ph'), bal = root.querySelector('.agc-sbal b'), balBox = root.querySelector('.agc-sbal');
    const reels = [...root.querySelectorAll('.agc-reel')], hint = root.querySelector('.agc-hint');
    const btn = root.querySelector('[data-spin]'), left = root.querySelector('.agc-left'), win = root.querySelector('.agc-win');
    const msg = root.querySelector('.agc-msg'), seen = gate(root);
    const img = n => n ? `<span><img src="${base}i-${n}.png" alt="" width="40" height="40"></span>` : '<span></span>';
    const LOOPS = 4;                            // three rows show at a time
    // what each spin lands on, in order: two coin wins, then the jackpot
    const PLAN = [
      { mid: ['seven', 'spade', 'seven'], coins: 50 },
      { mid: ['cherry', 'cherry', 'diamond'], coins: 100 },
      { mid: ['coin', 'seven', 'coin'], coins: 50 },
      { mid: ['seven', 'seven', 'seven'], jackpot: true }
    ];
    const AFTER = [PLAN[1], PLAN[0], PLAN[2]];   // the jackpot is won once; after that only coins
    let balance, spins, turn, busy;

    function strip(mid, i) {                     // a long strip ending with [above, mid, below]
      const seq = [];
      for (let k = 0; k < LOOPS * ICONS.length; k++) seq.push(ICONS[(k + i * 2) % ICONS.length]);
      seq.push(ICONS[(i + 1) % ICONS.length], mid, ICONS[(i + 3) % ICONS.length]);
      return seq;
    }
    function rest() {
      reels.forEach(r => { r.innerHTML = `<div class="agc-strip">${['', 'seven', ''].map(img).join('')}</div>`; });
      hint.hidden = false;
    }
    function state() {
      left.textContent = `${spins} Spins Left`; left.classList.toggle('none', spins === 0);
      const out = spins === 0, poor = balance < 1000;
      btn.classList.toggle('off', out || poor);
      msg.hidden = !(out || poor) || busy;
      if (out) msg.innerHTML = '<b>You got no spins left</b>Come back tomorrow to spin or check out other prizes.';
      else if (poor) msg.innerHTML = '<b>Insufficient coins to spin</b>Go to earn section to earn coins.';
      root.querySelector('.agc-reels').classList.toggle('dim', !msg.hidden);
    }
    function start() { balance = 10000; spins = 10; turn = 0; busy = false; bal.textContent = fmt(balance); win.className = 'agc-win'; rest(); state(); }

    async function spin() {
      await press(btn);
      busy = true; state(); hint.hidden = true; win.className = 'agc-win';
      const plan = turn < PLAN.length ? PLAN[turn] : AFTER[(turn - PLAN.length) % AFTER.length]; turn++;
      const was = balance; balance -= 1000; spins -= 1; tick(bal, was, balance, 350); left.textContent = `${spins} Spins Left`;
      await Promise.all(reels.map((r, i) => {
        const seq = strip(plan.mid[i], i);
        r.innerHTML = `<div class="agc-strip">${seq.map(img).join('')}</div>`;
        const s = r.firstChild, end = -(seq.length - 3) / seq.length * 100;   // % of the strip's own height
        s.style.transform = `translateY(${end}%)`;
        return s.animate([{ transform: 'translateY(0)' }, { transform: `translateY(${end}%)` }],
          { duration: calm ? 1 : 1500 + i * 450, easing: 'cubic-bezier(.2,.7,.2,1)' }).finished
          .then(() => r.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(3%)' }, { transform: 'translateY(0)' }], { duration: 180 }).finished);
      }));
      // the "you won" overlay comes only after the reels have stopped
      if (plan.jackpot) {
        win.innerHTML = '<span class="j">JACKPOT</span><small>You Won</small><b>Wynk Music Subscription Worth ₹600</b><small>Your jackpot is added in ‘My Rewards’</small>';
        win.className = 'agc-win on jack';
        await wait(2600);
      } else {
        win.innerHTML = `<small>You Won</small><b><i class="agc-c">${COIN}</i>${plan.coins}</b>`;
        win.className = 'agc-win on';
        await wait(900);
        const w0 = balance; balance += plan.coins;
        await fly(stage, win.querySelector('.agc-c'), balBox, 5);
        await tick(bal, w0, balance, 350);
        await wait(500);
      }
      win.className = 'agc-win';
      busy = false; state();
    }
    start();
    (async () => {
      do {
        await seen(); start();
        await wait(1400);
        for (let k = 0; k < PLAN.length; k++) { await seen(); await spin(); await wait(800); }
        await wait(1200);
      } while (!calm);
    })();
  });
})();
