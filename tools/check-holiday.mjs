#!/usr/bin/env node
/* Checks the holiday snow: that it is on for the right dates and only those,
   that ?holiday wins over the calendar, that nothing is downloaded out of
   season, and that the page raises no errors with it on.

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
    await page.waitForTimeout(400);
    const on = await page.evaluate(() => document.documentElement.hasAttribute('data-holiday'));
    say(on === want && fetched === want && !errors.length,
      `${when} ${timezoneId} ${q || '(no switch)'} -> ${on ? 'on' : 'off'}${errors.length ? ' ' + errors[0] : ''}`);
    await ctx.close();
  })));
await browser.close();
console.log(bad ? bad + ' failed' : 'all good');
process.exit(bad ? 1 : 0);
