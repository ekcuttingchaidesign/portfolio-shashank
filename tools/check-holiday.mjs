#!/usr/bin/env node
/* Checks the holiday snow: that it is on for the right dates and only those,
   that ?holiday wins over the calendar, that nothing is downloaded out of
   season, and that the page raises no errors with it on. Then that the closing
   line changes back, and that the countdown is up on the 31st and no other day.

     node serve.js 8000 &
     node tools/check-holiday.mjs [http://localhost:8000]

   Needs Playwright, which is not a dependency of this repo. */
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.argv[2] || 'http://localhost:8000';

const DATES = [
  ['2026-12-19T23:59:00', '', false], ['2026-12-20T00:01:00', '', true],
  ['2026-12-31T23:59:00', '', true],  ['2027-01-01T00:01:00', '', true],
  ['2027-01-05T23:59:00', '', true],  ['2027-01-06T00:01:00', '', false],
  ['2031-12-24T12:00:00', '', true],  ['2026-11-25T12:00:00', '', false],
  ['2026-07-01T12:00:00', '?holiday=1', true], ['2026-12-25T12:00:00', '?holiday=0', false],
];
let bad = 0;
const say = (ok, what) => { if (!ok) bad++; console.log((ok ? 'ok    ' : 'FAIL  ') + what); };

const browser = await chromium.launch();
await Promise.all([['Asia/Kolkata', '+05:30'], ['America/Los_Angeles', '-08:00']].flatMap(([timezoneId, off]) =>
  DATES.map(async ([when, q, want]) => {
    const ctx = await browser.newContext({ timezoneId });
    const page = await ctx.newPage();
    /* Only the page and its scripts: the films and art have no say in this. */
    await page.route(/\.(mp4|webp|png|woff2|jpe?g)|googleapis|goatcounter|zgo\.at/, r => r.abort());
    await page.clock.setFixedTime(new Date(when + (when.includes('-07-') && off === '-08:00' ? '-07:00' : off)));
    let fetched = false; const errors = [];
    page.on('request', r => { if (/holiday\.js/.test(r.url())) fetched = true; });
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(base + '/' + q, { waitUntil: 'domcontentloaded' });
    /* Off is the absence of something, so it is given time to go wrong. On is
       waited for, because the script is still on its way when the page is not. */
    if (want) await page.waitForFunction(() => /^You stayed/.test(document.querySelector('.lw-bubble').textContent), null, { timeout: 15000, polling: 100 }).catch(() => {});
    else await page.waitForTimeout(400);
    const on = await page.evaluate(() => document.documentElement.hasAttribute('data-holiday'));
    const line = await page.evaluate(() => document.querySelector('.lw-bubble').textContent);
    say(on === want && fetched === want && /^You stayed for/.test(line) === want && !errors.length,
      `${when} ${timezoneId} ${q || '(no switch)'} -> ${on ? 'on' : 'off'}${errors.length ? ' ' + errors[0] : ''}`);
    await ctx.close();
  })));

/* The 9 to 5 card (?cut=0), scrolled past 5 o'clock, on four evenings, and the
   opening that has no such card, where nothing is to be made for it. */
const CARD = [
  ['2026-12-30T20:17:30+05:30', null, null, '?cut=0'],
  ['2026-12-31T20:17:30+05:30', /^03:4\d:\d\d$/, /^to 2027$/, '?cut=0'],
  ['2027-01-01T20:17:30+05:30', /^Happy$/, /^2027$/, '?cut=0'],
  ['2026-07-01T20:17:30+05:30', /^03:4\d:\d\d$/, /^to 2027$/, '?cut=0&holiday=eve'],
  ['2026-12-31T20:17:30+05:30', 'hat', null, '?cut=hat'],
];
await Promise.all(CARD.map(async ([when, left, right, q = '']) => {
  const ctx = await browser.newContext({ timezoneId: 'Asia/Kolkata', viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route(/\.mp4|googleapis|goatcounter|zgo\.at/, r => r.abort());
  await page.addInitScript(t => {      /* the right day, and still running */
    const D = Date, off = new D(t) - D.now();
    window.Date = class extends D {
      constructor(...a) { if (a.length) super(...a); else super(D.now() + off); }
      static now() { return D.now() + off; }
    };
  }, when);
  await page.goto(base + '/' + q, { waitUntil: 'load' });
  await page.evaluate(() => {
    const s = document.getElementById('outside-work');
    scrollTo(0, s.offsetTop + (s.offsetHeight - innerHeight) * .087);
  });
  await page.waitForTimeout(5000);
  const got = await page.evaluate(() => ({
    out: !!document.querySelector('.lw-dial[data-out]'),
    buried: [...document.querySelectorAll('.hs-shut path')].some(p => p.getAttribute('fill') === '#F6F9FF' && p.getAttribute('d')),
    seen: +getComputedStyle(document.querySelector('.lw-dial').parentElement).opacity > .9,
    made: !!document.querySelector('.hs-shut, .hs-board'),
    walls: [...document.querySelectorAll('.hs-board[data-on] text')].map(t => t.textContent)
  }));
  if (left === 'hat') {
    say(!got.made && !errors.length, `${when.slice(0, 16)} ${q} the hat's opening -> ${got.made ? 'something on a clock nobody sees' : 'left alone'}${errors.length ? ' ' + errors[0] : ''}`);
    return ctx.close();
  }
  const walls = left ? left.test(got.walls[0]) && right.test(got.walls[1]) : !got.walls.length;
  say(got.seen && got.out && got.buried && walls && !errors.length,
    `${when.slice(0, 16)} ${q && q + ' '}the card -> ${got.walls.join(' ') || 'no countdown'}${errors.length ? ' ' + errors[0] : ''}`);
  await ctx.close();
}));
await browser.close();
console.log(bad ? bad + ' failed' : 'all good');
process.exit(bad ? 1 : 0);
