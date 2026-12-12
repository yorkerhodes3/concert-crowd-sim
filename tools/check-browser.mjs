import assert from 'node:assert/strict';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { servePages } from './preview.mjs';

const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome' });
const servers = [];
let consumerDir;
try {
  let base = process.argv[2];
  if (!base) {
    const local = await servePages();
    servers.push(local.server);
    base = local.url;
  }
  for (const [width, height] of [[1280, 720], [390, 844]]) {
    const mobile = width === 390;
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: mobile, reducedMotion: mobile ? 'reduce' : 'no-preference' });
    const page = await context.newPage();
    const errors = [], outside = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
    page.on('request', r => { if (!r.url().startsWith(base)) outside.push(r.url()); });
    const response = await page.goto(base);
    assert.equal(response.status(), 200);
    const canvas = page.locator('#stage canvas'), next = page.getByRole('button', { name: 'Next exhibit' });
    await canvas.waitFor();
    await page.waitForFunction(() => document.getElementById('controls').disabled === false);
    await next.scrollIntoViewIfNeeded();
    const framing = await page.evaluate(() => {
      const stage = document.getElementById('stage').getBoundingClientRect();
      const c = document.querySelector('#stage canvas'), band = c.getBoundingClientRect();
      const next = document.getElementById('next'), b = next.getBoundingClientRect();
      const x = b.left + b.width / 2, y = b.top + b.height / 2;
      const pixels = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      return {
        clear: (band.top - stage.top) / stage.height, bottom: Math.abs(band.bottom - stage.bottom),
        overControl: y >= band.top && y < band.bottom, reachesHost: next.contains(document.elementFromPoint(x, y)),
        painted: pixels.some((v, i) => i % 4 === 3 && v > 0),
        transparent: pixels.some((v, i) => i % 4 === 3 && v === 0),
        fits: document.documentElement.scrollWidth <= innerWidth,
      };
    });
    assert.ok(framing.clear >= .699 && framing.bottom < 1);
    for (const key of ['overControl', 'reachesHost', 'painted', 'transparent', 'fits']) assert.ok(framing[key], key);
    assert.equal(await canvas.getAttribute('aria-hidden'), 'true');
    await (mobile ? next.tap() : next.click());
    assert.equal(await page.locator('#exhibit-title').innerText(), 'Blue hour');
    await next.focus(); await page.keyboard.press('Enter');
    assert.equal(await page.locator('#exhibit-title').innerText(), 'Afterglow');
    if (mobile) assert.equal(await page.locator('#pause').innerText(), 'Resume crowd');
    await page.locator('#hide').click(); assert.equal(await canvas.isVisible(), false);
    await next.click(); assert.equal(await page.locator('#exhibit-title').innerText(), 'First light');
    await page.locator('#hide').click(); assert.equal(await canvas.isVisible(), true);

    await context.setOffline(true);
    if (!mobile) await page.locator('#pause').click();
    assert.equal(await page.locator('#pause').innerText(), 'Resume crowd');
    const frozen = await canvas.evaluate(c => c.toDataURL());
    await page.locator('#invite').click();
    assert.match(await page.locator('#outcome').innerText(), /Holding/);
    await next.click(); await page.locator('#reveal').click();
    assert.match(await page.locator('#outcome').innerText(), /Reply: left/);
    await page.locator('#reveal').click();
    assert.match(await page.locator('#outcome').innerText(), /No open call/);
    await page.getByRole('button', { name: 'Start wave' }).click();
    await page.getByLabel('Chant lead').selectOption('right');
    await page.getByRole('button', { name: 'Start chant' }).click();
    assert.match(await page.locator('#outcome').innerText(), /right calls toward left/);
    assert.equal(await canvas.evaluate(c => c.toDataURL()), frozen);
    await page.locator('#pause').click();
    assert.equal(await page.locator('#pause').innerText(), 'Pause crowd');
    await page.waitForFunction(still => document.querySelector('#stage canvas').toDataURL() !== still, frozen);
    for (const [preset, target] of [['the-entrance', 'center'], ['catch-the-beat', 'all']]) {
      await page.locator('#preset').selectOption(preset); await page.locator('#invite').click();
      assert.match(await page.locator('#outcome').innerText(), new RegExp(`Listening: ${target}`));
      await page.locator('#cancel').click(); await page.locator('#reveal').click();
      assert.match(await page.locator('#outcome').innerText(), /No open call/);
    }
    await context.setOffline(false);
    await page.getByRole('link', { name: 'Method', exact: true }).click();
    await page.locator('#embed').waitFor();
    assert.equal(new URL(page.url()).href, new URL('method.html', base).href);
    assert.deepEqual(errors, []); assert.deepEqual(outside, []);
    console.log(`${width}x${height}: click/touch/keyboard, safe area, viewer controls, offline cues and method navigation passed.`);
    await context.close();
  }

  await checkGroupCues(browser, base);

  // Use the documented example verbatim under a different Pages project name.
  consumerDir = await mkdtemp(join(tmpdir(), 'concert-pages-check-'));
  const nested = join(consumerDir, 'exhibit');
  await mkdir(nested);
  await cp(new URL('../docs/crowd/', import.meta.url), join(nested, 'crowd'), { recursive: true });
  const readme = await readFile(new URL('../README.md', import.meta.url), 'utf8');
  const snippet = /```html\r?\n([\s\S]*?)\r?\n```/.exec(readme);
  assert.ok(snippet, 'README embed example');
  await writeFile(join(nested, 'index.html'), '<!doctype html><meta charset="utf-8">' + snippet[1]);
  const consumer = await servePages({ directory: consumerDir, prefix: '/another-showcase/' });
  servers.push(consumer.server);
  const host = await browser.newPage();
  const errors = [];
  host.on('pageerror', e => errors.push(e.message));
  await host.goto(consumer.url + 'exhibit/');
  await host.locator('#stage canvas').waitFor();
  await host.locator('#invite').click(); await host.locator('#reveal').click();
  await host.locator('#wave').click(); await host.locator('#chant').click(); await host.locator('#settle').click();
  assert.equal(await host.locator('#exhibit').innerText(), 'New exhibit');
  await host.locator('#visibility').click(); assert.equal(await host.locator('canvas').isVisible(), false);
  assert.deepEqual(errors, []);
  console.log('README embed passed at /another-showcase/exhibit/ with only the vendored crowd modules.');
} finally {
  await browser.close();
  for (const server of servers) await new Promise(resolve => server.close(resolve));
  if (consumerDir) await rm(consumerDir, { recursive: true });
}

async function checkGroupCues(browser, base) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.clock.install({ time: new Date('2026-01-01T10:00:00Z') });
  await page.clock.pauseAt(new Date('2026-01-01T10:00:01Z'));
  await page.goto(base);
  await page.locator('#preset').selectOption('catch-the-beat'); // 120 BPM: two beats per second.
  const canvas = page.locator('#stage canvas');
  const skyline = () => canvas.evaluate(c => {
    const w = c.width, h = c.height, pixels = c.getContext('2d').getImageData(0, 0, w, h).data;
    const scores = [0, 0, 0];
    for (let x = 0; x < w; x += 3) {
      for (let y = 0; y < h; y++) {
        if (pixels[(y * w + x) * 4 + 3] < 128) continue;
        scores[Math.floor(3 * x / w)] += (1 - y / h) ** 3;
        break;
      }
    }
    return scores;
  });
  const idle = await skyline();
  async function expectRise(ms, side) {
    await page.clock.fastForward(ms);
    const rise = (await skyline()).map((score, i) => score - idle[i]);
    assert.ok(rise[side] > 1 && rise[side] === Math.max(...rise), `Expected section ${side} to rise: ${rise}`);
  }
  await page.locator('#wave-pace').selectOption('2');
  await page.locator('#wave').click();
  await expectRise(32, 0);
  await expectRise(468, 1);
  await expectRise(500, 2);
  await page.locator('#wave-pace').selectOption('4');
  await expectRise(1000, 1);
  await expectRise(1000, 0);
  await expectRise(2000, 2);

  await page.locator('#chant-lead').selectOption('right');
  await page.locator('#chant').click();
  await expectRise(625, 2);
  await expectRise(2000, 0);
  await page.clock.fastForward(2000);
  const settled = await skyline();
  assert.ok(settled.every((score, i) => Math.abs(score - idle[i]) < 4), 'The chant should settle without a stop cue');
  await page.locator('#wave').click();
  await page.locator('#preset').selectOption('your-turn');
  const reset = await canvas.evaluate(c => c.toDataURL());
  await page.locator('#wave-pace').selectOption('8');
  await page.clock.fastForward(1000);
  assert.equal(await canvas.evaluate(c => c.toDataURL()), reset, 'Changing an inactive wave pace must not restart it after a preset switch');
  assert.equal(await page.locator('#exhibit-title').innerText(), 'First light');
  await page.close();
  console.log('Rendered wave crossed, reflected twice and changed pace; the right-led chant handed off and settled without advancing the exhibit.');
}
