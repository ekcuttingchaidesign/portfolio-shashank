/* /work/airtel-gaming/coins/ — the three rebuilt interactions.
   1. Home: coins stack on an overlay, then fly into the balance pill.
   2. Earn: the daily claim bar and the daily watch goals.
   3. Redeem: the slot machine.
   The original motion files are gone; these are rebuilt from the designs. */
(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = ms => new Promise(r => setTimeout(r, calm ? Math.min(ms, 60) : ms));
  const fmt = n => n.toLocaleString('en-IN');
  const COIN = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="#B97A08"/><circle cx="20" cy="19" r="18" fill="#F6C23A"/><circle cx="20" cy="19" r="13.5" fill="#E9A91C"/><path d="M20 9.5c1 5.6 3.9 8.5 9.5 9.5-5.6 1-8.5 3.9-9.5 9.5-1-5.6-3.9-8.5-9.5-9.5 5.6-1 8.5-3.9 9.5-9.5z" fill="#FFF3C4"/></svg>';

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
      c.className = 'agc-fly'; c.innerHTML = COIN;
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

  /* run once when the demo scrolls into view */
  function onSeen(el, fn) {
    if (!('IntersectionObserver' in window)) return fn();
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.disconnect(); fn(); } }), { threshold: .45 });
    io.observe(el);
  }

  /* ---------- 1. home: stack, then collect ---------- */
  document.querySelectorAll('[data-agc="home"]').forEach(root => {
    const stage = root.querySelector('.agc-ph'), veil = root.querySelector('.agc-veil'), pile = root.querySelector('.agc-pile');
    const pill = root.querySelector('.agc-pill'), count = pill.querySelector('b'), tag = root.querySelector('.agc-claimtag');
    const gain = root.querySelector('.agc-gain'), again = root.querySelector('[data-again]');
    let busy = false;
    async function play() {
      if (busy) return; busy = true; again.disabled = true;
      count.textContent = '0'; tag.hidden = false; pile.innerHTML = ''; gain.classList.remove('on');
      await wait(500);
      veil.classList.add('on');
      await wait(350);
      const N = 8;
      for (let i = 0; i < N; i++) {                       // coins drop and stack
        const c = document.createElement('i'); c.innerHTML = COIN; c.style.setProperty('--i', i);
        pile.appendChild(c);
        c.animate([{ transform: 'translateY(-260%) scale(.9)', opacity: 0 }, { transform: 'translateY(8%)', opacity: 1, offset: .75 }, { transform: 'none', opacity: 1 }],
          { duration: calm ? 1 : 340, easing: 'cubic-bezier(.3,.7,.3,1)' });
        await wait(110);
      }
      gain.classList.add('on');
      await wait(900);
      gain.classList.remove('on');
      const coins = [...pile.children].reverse();
      let got = 0;
      await Promise.all(coins.map((c, i) => new Promise(async done => {  // top coin leaves first
        await wait(i * 90);
        c.style.visibility = 'hidden';
        await fly(stage, c, pill, 1, () => { got += 100 / N; count.textContent = fmt(Math.round(got)); });
        done();
      })));
      count.textContent = '100'; tag.hidden = true;
      await wait(250);
      veil.classList.remove('on');
      busy = false; again.disabled = false;
    }
    again.addEventListener('click', play);
    onSeen(root, play);
  });

  /* ---------- 2. earn: claim bar and watch goals ---------- */
  document.querySelectorAll('[data-agc="earn"]').forEach(root => {
    const stage = root.querySelector('.agc-ph'), bal = root.querySelector('.agc-bal b'), balBox = root.querySelector('.agc-bal');
    const bar = root.querySelector('.agc-claim'), fill = bar.querySelector('.agc-fill'), day = bar.querySelector('.agc-day');
    const claim = root.querySelector('[data-claim]'), claimNote = root.querySelector('.agc-claim-note');
    const goals = root.querySelector('.agc-goals'), gfill = goals.querySelector('.agc-gfill'), stops = [...goals.querySelectorAll('.agc-stop')];
    const go = root.querySelector('[data-go]'), mins = root.querySelector('.agc-mins'), reset = root.querySelector('[data-reset]');
    let balance = 10000, running = false;
    const add = async (from, n) => { const was = balance; balance += n; await fly(stage, from, balBox, Math.min(8, Math.max(3, n / 25))); await tick(bal, was, balance, 400); };

    function start() {
      balance = 10000; bal.textContent = fmt(balance); running = false;
      bar.classList.remove('done'); fill.style.width = '0%'; day.textContent = 'Day 1';
      claim.disabled = true; claim.textContent = 'Claim'; claimNote.textContent = 'Claim coins for 30 days continuously.';
      gfill.style.width = '0%'; stops.forEach(s => s.classList.remove('hit')); go.disabled = false; go.textContent = 'Go'; mins.textContent = 'Watched 0 mins today';
      requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.width = '100%'; }));
      setTimeout(() => { claim.disabled = false; }, calm ? 0 : 1300);
    }
    claim.addEventListener('click', async () => {
      claim.disabled = true; claim.textContent = 'Claimed';
      await add(bar.querySelector('.agc-prize'), 100);
      bar.classList.add('done'); fill.style.width = '0%'; day.textContent = 'Day 2';
      claimNote.textContent = 'Day 1 claimed. Come back tomorrow for Day 2.';
    });
    go.addEventListener('click', async () => {
      if (running) return; running = true; go.disabled = true; go.textContent = 'Watching';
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
    });
    reset.addEventListener('click', start);
    onSeen(root, start);
  });

  /* ---------- 3. redeem: the slot machine ---------- */
  document.querySelectorAll('[data-agc="slot"]').forEach(root => {
    const base = root.dataset.img, ICONS = ['seven', 'cherry', 'spade', 'coin', 'diamond'];
    const stage = root.querySelector('.agc-ph'), bal = root.querySelector('.agc-sbal b'), balBox = root.querySelector('.agc-sbal');
    const reels = [...root.querySelectorAll('.agc-reel')], hint = root.querySelector('.agc-hint');
    const btn = root.querySelector('[data-spin]'), left = root.querySelector('.agc-left'), win = root.querySelector('.agc-win');
    const msg = root.querySelector('.agc-msg'), reset = root.querySelector('[data-reset]');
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
      btn.disabled = busy || out || poor; btn.classList.toggle('off', out || poor);
      msg.hidden = !(out || poor) || busy;
      if (out) msg.innerHTML = '<b>You got no spins left</b>Come back tomorrow to spin or check out other prizes.';
      else if (poor) msg.innerHTML = '<b>Insufficient coins to spin</b>Go to earn section to earn coins.';
      root.querySelector('.agc-reels').classList.toggle('dim', !msg.hidden);
    }
    function start() { balance = 10000; spins = 10; turn = 0; busy = false; bal.textContent = fmt(balance); win.className = 'agc-win'; rest(); state(); }

    btn.addEventListener('click', async () => {
      if (busy || spins === 0 || balance < 1000) return;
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
    });
    reset.addEventListener('click', start);
    start();
  });
})();
