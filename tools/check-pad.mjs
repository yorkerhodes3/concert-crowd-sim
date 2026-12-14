import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { chromium } from 'playwright-core';
import { createPadBroker } from './pad-broker.mjs';
import { servePages } from './preview.mjs';

const textIs = (page, selector, text) => page.waitForFunction(([s,t]) => document.querySelector(s).textContent.includes(t), [selector,text]);
async function skyline(page) {
  return page.locator('#cast').evaluate(async c => {
    await new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok)));
    const data = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    const heights = new Array(c.width).fill(0);
    for (let x = 0; x < c.width; x++) {
      for (let y = 0; y < c.height; y++) if (data[(c.width * y + x) * 4 + 3] > 128) { heights[x] = c.height - y; break; }
    }
    return heights;
  });
}
export async function checkPad(browser, base) {
  const broker = createPadBroker({ origins: [new URL(base).origin] }); let requests = 0;
  broker.on('request', () => { requests++; });
  await new Promise(resolve => broker.listen(0, '127.0.0.1', resolve));
  const endpoint = `http://127.0.0.1:${broker.address().port}/`;
  const desktop = await browser.newContext({ viewport: { width: 1240, height: 850 } });
  const touch = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const host = await desktop.newPage(), phone = await touch.newPage(), errors = [], loaded = new Set();
  for (const p of [host,phone]) { p.setDefaultTimeout(12_000); p.on('pageerror', e => errors.push(e.message)); }
  let scoreLoads = 0;
  host.on('request', r => {
    if (r.url() === base + 'scores/herop.json') scoreLoads++;
    if (r.url().startsWith(base) && r.url().endsWith('.js')) loaded.add(r.url().slice(base.length));
  });
  try {
    await phone.clock.install();
    await host.goto(base + 'compare.html'); await host.locator('#play:enabled').waitFor();
    const sheet = { version: 1, title: 'Blank receiver canvas', seed: 41, duration: 64,
      tempo: [{ at: 0, bpm: 120 }], chapters: [{ at: 0, title: 'Stage', view: 'wide' }], cues: [] };
    await host.locator('#scripts summary').click(); await host.locator('#editor').fill(JSON.stringify(sheet)); await host.locator('#apply').click();
    await host.locator('#next-step').click(); await host.locator('#remote-pad summary').click();
    assert.equal(requests, 0); assert.ok(![...loaded].some(name => name.startsWith('pad/')));
    const initial = new Set(loaded);
    await host.locator('#pad-broker').fill(endpoint);
    async function join() {
      await host.locator('#pad-invite').click(); await host.locator('#pad-link:visible').waitFor();
      await phone.goto(await host.locator('#pad-link').getAttribute('href'));
      await phone.locator('#join:enabled').tap(); await host.locator('#pad-arm:visible').waitFor();
      assert.equal(await host.locator('#pad-words').innerText(), await phone.locator('#words').innerText());
      assert.equal((await phone.locator('#words').innerText()).split(' ').length, 7);
      assert.ok(await phone.locator('#slot-0').isDisabled(), 'code alone must never arm the bank');
      await host.locator('#pad-arm').click(); await phone.locator('#slot-0:enabled').waitFor();
    }
    await join();
    assert.equal(await phone.locator('#bank button').count(), 8);
    assert.ok(await phone.locator('#bank button').evaluateAll(bs => bs.every(b => b.clientWidth >= 48 && b.clientHeight >= 48)));
    assert.ok(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.ok(await phone.evaluate(() => document.querySelector('#bank').getBoundingClientRect().bottom + scrollY <= innerHeight),
      'the full 2 x 4 armed touch bank should fit the tested portrait height');
    const signalingDone = requests;
    await phone.locator('#slot-0').focus(); await phone.keyboard.press('Space'); await textIs(phone, '#slot-0', 'queued');
    await phone.locator('#slot-1').tap(); await textIs(host, '#pad-lanes', 'left-claps: queued');
    assert.equal(scoreLoads, 1, 'the receiver reuses its bundled score without downloading it twice');
    const added = [...loaded].filter(name => !initial.has(name));
    const bytes = (await Promise.all(added.map(async name => gzipSync(await readFile(new URL('../docs/' + name, import.meta.url)), { level: 9 }).length)))
      .reduce((a,b) => a + b, 0);
    assert.ok(added.includes('pad/peer.js') && bytes + 2048 <= 50 * 1024, `Receiver lazy load: ${bytes} bytes gzip`);
    await host.locator('#play').click();
    await host.waitForFunction(() => Number(document.querySelector('#seek').value) >= 2.8);
    await host.locator('#play').click(); await textIs(phone, '#slot-1', 'playing');
    await phone.locator('#slot-0').tap(); await textIs(phone, '#slot-0', 'off');
    const high = await skyline(host), held = await host.locator('#seek').inputValue();
    const gain = phone.getByRole('slider', { name: 'Left claps gain' });
    await gain.fill('0.5'); await textIs(host, '#pad-lanes', 'left-claps: playing 50%');
    await phone.locator('#stop').tap(); await textIs(host, '#pad-lanes', 'No remote lanes');
    const resting = await skyline(host), delta = high.map((h, x) => h - resting[x]);
    const raised = delta.slice(0, Math.floor(delta.length / 3)).filter(h => h >= 2).length;
    assert.ok(raised >= 10, `Remote claps must raise the left skyline at the frozen host time: ${raised} columns, peak ${Math.max(...delta)} px.`);
    assert.ok(delta.slice(Math.ceil(delta.length / 2)).every(d => d === 0), 'the right skyline must remain untouched');
    assert.equal(await host.locator('#seek').inputValue(), held);
    assert.deepEqual(JSON.parse(await host.locator('#editor').inputValue()), sheet);
    await phone.locator('#grid').selectOption('now'); await phone.locator('#slot-5').tap(); await textIs(host, '#pad-lanes', 'wave: playing');
    await host.locator('#next-step').click(); await textIs(phone, '#slot-5', 'off');
    assert.equal(requests, signalingDone, 'latching, ACKs, stopping and seek snapshots must not use the broker');

    const video = await readFile(new URL('../test/fixtures/clock.webm', import.meta.url));
    await host.locator('#sources summary').click(); await host.locator('#file').setInputFiles({ name: 'private-test.webm', mimeType: 'video/webm', buffer: video });
    await textIs(host, '#score-title', 'private-test.webm');
    await phone.locator('#slot-1').tap(); await textIs(host, '#pad-lanes', 'left-claps: playing');
    await host.locator('video').evaluate(v => { v.currentTime = 1.1; });
    await textIs(phone, '#slot-1', 'off'); assert.ok(!(await phone.locator('body').innerText()).includes('private-test'));
    await host.locator('#open-overlay').click(); await host.locator('#room-fullscreen').click();
    await host.waitForFunction(() => document.fullscreenElement?.id === 'performance');
    await host.locator('#play').click();
    await phone.locator('#slot-2').tap(); await textIs(host, '#pad-lanes', 'sway: playing');
    await host.locator('#hud-pad-stop').click(); await textIs(phone, '#slot-2', 'off');
    assert.equal(await host.locator('video').evaluate(v => v.paused), false);
    await host.locator('#play').click();
    await host.locator('#room-fullscreen').click(); await host.waitForFunction(() => !document.fullscreenElement);
    await host.locator('video').evaluate(v => { v.currentTime = 3.52; });
    await textIs(phone, '#meter', '3.5'); await phone.locator('#slot-4').tap(); await textIs(host, '#pad-lanes', 'jump: playing');
    await host.locator('#play').click(); await textIs(phone, '#slot-4', 'off');
    assert.ok(await host.locator('video').evaluate(v => !v.paused && v.currentTime < 3.5), 'the native loop must clear the old take');
    await host.locator('#play').click();
    await phone.locator('#slot-2').tap(); await textIs(host, '#pad-lanes', 'sway: playing');
    await phone.locator('#leave').tap(); await host.locator('#pad-invite:enabled').waitFor();
    assert.equal(await host.locator('#pad-lanes').innerText(), '');
    await join(); assert.equal(await phone.locator('#slot-2 span').innerText(), 'off');
    await phone.locator('#grid').selectOption('now'); await phone.locator('#slot-0').tap(); await textIs(host, '#pad-lanes', 'groove: playing');
    await phone.clock.pauseAt(await phone.evaluate(() => new Date(Date.now() + 2000).toISOString()));
    await host.locator('#pad-invite:enabled').waitFor({ timeout: 15_000 });
    assert.match(await host.locator('#pad-status').innerText(), /heartbeat lost|disconnected/i);
    assert.equal(await host.locator('#pad-lanes').innerText(), '');
    await phone.clock.resume();
    await phone.locator('#join-fields:enabled').waitFor();
    // Two otherwise valid local banks with a different revision must not arm.
    await touch.route('**/pad/bank.json', async route => {
      const response = await route.fetch(), pack = await response.json(); pack.pads[0].name += ' v2';
      await route.fulfill({ json: pack });
    });
    await host.locator('#pad-invite').click(); await host.locator('#pad-link:visible').waitFor();
    await phone.goto(await host.locator('#pad-link').getAttribute('href')); await phone.reload();
    await phone.locator('#join:enabled').tap(); await textIs(phone, '#status', 'mismatch');
    assert.ok(await phone.locator('#slot-0').isDisabled()); assert.ok(await host.locator('#pad-arm').isHidden());
    assert.deepEqual(errors, []);
    console.log(`Real RTC: matched words and host approval, two touch lanes, rendered claps, native seek/loop reset, stop, disconnect/rejoin, suspended heartbeat and pack mismatch passed. ${bytes} incremental lazy JS bytes (gzip -9); no broker cue traffic.`);
  } catch (error) {
    console.error('Host:', await host.locator('#pad-status').textContent({ timeout: 1000 }).catch(() => '(not mounted)'),
      'Producer:', await phone.locator('#status').textContent({ timeout: 1000 }).catch(() => '(not mounted)'), errors);
    throw error;
  } finally {
    await Promise.all([desktop.close(), touch.close()]); await new Promise(ok => broker.close(ok));
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome' });
  const { server, url } = await servePages();
  try { await checkPad(browser, url); }
  finally { await browser.close(); await new Promise(ok => server.close(ok)); }
}
