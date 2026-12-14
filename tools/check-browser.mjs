import assert from 'node:assert/strict';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { servePages } from './preview.mjs';
import { checkComparison } from './check-comparison.mjs';
import { checkPad } from './check-pad.mjs';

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
    await page.getByLabel('Movement', { exact: true }).selectOption('jump');
    await page.getByRole('button', { name: 'Cue movement' }).click();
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
    await checkStageView(page, mobile);
    await page.getByRole('link', { name: 'Method', exact: true }).click();
    await page.locator('#embed').waitFor();
    assert.equal(new URL(page.url()).href, new URL('method.html', base).href);
    assert.deepEqual(errors, []); assert.deepEqual(outside, []);
    console.log(`${width}x${height}: click/touch/keyboard, safe area, viewer controls, offline cues and method navigation passed.`);
    await context.close();
  }

  await checkGroupCues(browser, base);
  await checkComparison(browser, base);
  if (!process.argv[2]) await checkPad(browser, base);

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

async function checkStageView(page, tabFallback) {
  const stage = page.locator('#stage'), canvas = stage.locator('canvas'), screen = page.locator('#fullscreen');
  const originalCanvas = await canvas.elementHandle(), originalSize = await stage.boundingBox();
  const exhibit = await page.locator('#exhibit-title').innerText();
  await page.locator('#wave').click();
  await page.getByRole('button', { name: 'Pause crowd' }).click();
  const crowdHeight = () => canvas.evaluate(c => {
    const data = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    const first = data.findIndex((value, i) => i % 4 === 3 && value > 128);
    return first < 0 ? 0 : (c.height - Math.floor(first / (4 * c.width))) * c.clientHeight / c.height;
  });
  const inlineCrowd = await crowdHeight();
  if (tabFallback) await page.evaluate(() => Object.defineProperty(document, 'fullscreenEnabled', { value: false }));
  await screen.focus(); await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Exit full screen' }).waitFor();
  const size = await stage.boundingBox();
  assert.ok(size.height > originalSize.height && size.height >= (await page.evaluate(() => innerHeight)) * 0.8);
  assert.ok(inlineCrowd > 0 && await crowdHeight() > inlineCrowd * 1.15, 'enlarges the crowd, not just its backdrop');
  assert.equal(await page.evaluate(() => document.fullscreenElement?.id === 'main'), !tabFallback);
  assert.equal(await page.locator('#desk').isVisible(), false);
  if (tabFallback) assert.match(await page.locator('#screen-status').innerText(), /fills this tab/);
  await page.getByRole('button', { name: 'Show controls' }).click();
  assert.equal(await page.locator('#pause').innerText(), 'Resume crowd');
  await page.locator('#wave-pace').selectOption('8');
  assert.match(await page.locator('#outcome').innerText(), /8 beats outward/, 'the active wave survived entry');
  await page.getByRole('button', { name: 'Hide controls' }).click();
  if (tabFallback) await page.keyboard.press('Escape');
  else await screen.click();
  await page.getByRole('button', { name: 'Full screen', exact: true }).waitFor();
  assert.equal(await page.locator('#desk').isVisible(), true);
  assert.equal(await page.locator('#exhibit-title').innerText(), exhibit);
  assert.equal(await originalCanvas.evaluate(c => c === document.querySelector('#stage canvas')), true);
  assert.ok(Math.abs((await stage.boundingBox()).height - originalSize.height) < 1);
  assert.equal(await screen.evaluate(el => el === document.activeElement), true);
  if (!tabFallback) {
    await screen.click(); await page.waitForFunction(() => document.fullscreenElement);
    await page.evaluate(() => document.exitFullscreen()); // Browser-initiated exit, not the page button.
    await page.getByRole('button', { name: 'Full screen', exact: true }).waitFor();
  }
  console.log(`${tabFallback ? 'Full-tab fallback' : 'Native full screen'}: enlarged visual, operable desk, paused wave and return focus verified.`);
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
  await expectRise(200, 0);
  await expectRise(500, 1);
  await expectRise(300, 2);
  await page.locator('#wave-pace').selectOption('4');
  await expectRise(1460, 2); // Still on the right, no longer a mirror of the outward leg.
  await expectRise(780, 1);
  await expectRise(1000, 0);
  await expectRise(2320, 2);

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
  await checkPerformerCues(page, canvas);
  await page.close();
  console.log('Rendered wave crossed, returned more slowly and changed pace; the right-led chant handed off and settled without advancing the exhibit.');
}

async function checkPerformerCues(page, canvas) {
  const movement = page.getByLabel('Movement', { exact: true });
  const cue = page.getByRole('button', { name: 'Cue movement' });
  const image = () => canvas.evaluate(c => c.toDataURL());
  const names = ['hands-sway', 'fist-pump', 'jump', 'spin', 'overhead-clap', 'follow', 'dance-gather', 'look-gather'];
  const frames = new Set();
  await page.context().setOffline(true);
  for (const name of names) {
    await movement.selectOption(name);
    await cue.click();
    await page.clock.fastForward(800);
    const early = await image();
    await page.clock.fastForward(1350);
    const later = await image();
    assert.ok(early !== later, `${name} must move in the foreground`);
    frames.add(later);
  }
  assert.equal(frames.size, names.length, 'the eight cues must not render as the same routine');

  const camera = page.getByLabel('Crowd view');
  await page.locator('#pause').click();
  const rear = await image();
  await camera.selectOption('floor');
  assert.notEqual(await image(), rear, 'the camera should project the frozen gathering from another angle');
  await camera.selectOption('rear');
  assert.equal(await image(), rear, 'returning the camera must preserve the exact frozen pose');
  await page.locator('#pause').click();
  await camera.selectOption('floor');
  await movement.selectOption('follow'); await cue.click();
  await page.getByLabel('Leader signal').selectOption('mark');
  const target = page.getByLabel('Host target: left to right');
  const markerX = () => canvas.evaluate(c => {
    const pixels = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let total = 0, count = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] === 255 && pixels[i + 1] === 220 && pixels[i + 2] === 150 && pixels[i + 3] > 200) {
        total += (i / 4) % c.width; count++;
      }
    }
    return count ? total / (count * c.width) : NaN;
  });
  await target.focus(); await page.keyboard.press('Home'); await page.clock.fastForward(1000);
  assert.ok(await markerX() < 0.25, 'the host mark must reach the left of the floor');
  await page.keyboard.press('End'); await page.clock.fastForward(1000);
  assert.ok(await markerX() > 0.75, 'the host mark must travel to the right without restarting');
  await page.getByLabel('Leader signal').selectOption('direction');
  await target.focus(); await page.keyboard.press('Home'); await page.clock.fastForward(1000);
  await page.locator('#cancel').click(); await page.clock.fastForward(1000);
  assert.match(await page.locator('#outcome').innerText(), /Settled/);
  assert.equal(await page.locator('#exhibit-title').innerText(), 'First light');
  await page.context().setOffline(false);
  console.log('Eight performer cues rendered offline; raised/rear view, live leader controls, and independent exhibit verified.');
}
