import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { starterScore } from '../docs/crowd/score.js';

const seek = (page, seconds) => page.locator('#seek').evaluate((slider, t) => {
  slider.value = String(t); slider.dispatchEvent(new Event('input', { bubbles: true }));
}, seconds);
const position = async page => Number(await page.locator('#seek').inputValue());
async function downloadJSON(page, button) {
  const [file] = await Promise.all([page.waitForEvent('download'), button.click()]);
  const stream = await file.createReadStream(), chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export async function checkComparison(browser, base) {
  const url = new URL('compare.html', base).href;
  const context = await browser.newContext({ viewport: { width: 1250, height: 800 }, reducedMotion: 'reduce' });
  const page = await context.newPage(), outside = [], errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => { if (!r.url().startsWith(base) && !r.url().startsWith('blob:')) outside.push(r.url()); });
  await page.clock.install({ time: new Date('2026-01-01T10:00:00Z') });
  await page.clock.pauseAt(new Date('2026-01-01T10:00:01Z'));
  await page.goto(url); await page.locator('#play:enabled').waitFor();
  assert.equal(await page.locator('#chapters button').count(), 11);
  assert.equal(Number(await page.locator('#seek').getAttribute('max')), 147.901);
  await page.context().setOffline(true);
  await page.clock.fastForward(2500); assert.equal(await position(page), 0);
  await page.locator('#play').click();
  const seen = new Set();
  for (let second = 0; second < 148; second++) {
    await page.clock.fastForward(1000);
    seen.add(await page.locator('#passage-title').innerText());
  }
  assert.equal(seen.size, 11); assert.ok((await position(page)) < 0.2, 'the full read-through must loop after 147.901 s');
  await page.locator('#play').click();
  await seek(page, 62); await page.locator('#play').click(); await page.clock.fastForward(1480);
  assert.ok(Math.abs((await position(page)) - 63.48) < 0.06);
  assert.match(await page.locator('#layers').innerText(), /release · right/);
  await page.locator('#play').click();
  const frozen = await position(page); await page.clock.fastForward(3000); assert.equal(await position(page), frozen);
  await page.locator('#back-step').click(); assert.ok(Math.abs((await position(page)) - frozen + 0.25) < 0.011);
  await page.locator('#next-step').click(); assert.equal(await position(page), frozen);
  await seek(page, 147.7); await page.locator('#play').click(); await page.clock.fastForward(800);
  assert.ok(Math.abs((await position(page)) - 0.599) < 0.06, 'full concert must wrap into its opening');
  await page.locator('#play').click();
  await page.locator('#chapters button').nth(4).click();
  await page.locator('#repeat').selectOption('passage');
  await seek(page, 69.25); await page.locator('#play').click(); await page.clock.fastForward(750);
  assert.ok(Math.abs((await position(page)) - 60) < 0.06, 'repeat the selected 59.5–69.5 s passage');
  await page.locator('#play').click();
  await page.locator('#view').selectOption('floor'); assert.equal(await page.locator('#view-label').innerText(), 'Raised floor');
  await page.locator('#scripts summary').click();
  const before = await downloadJSON(page, page.locator('#save-score'));
  await page.locator('#editor').fill(JSON.stringify({ ...before, cues: [{ action: 'made-up', start: 0, end: 5 }] }));
  await page.locator('#apply').click();
  assert.match(await page.locator('#editor-status').innerText(), /Not applied:.*unknown action/);
  assert.deepEqual(await downloadJSON(page, page.locator('#save-score')), before);
  await page.locator('#control-score').click(); assert.equal(await page.locator('#score-title').innerText(), 'Control reel');
  const alternate = starterScore(24, 'A different show');
  await page.locator('#score-file').setInputFiles({ name: 'another.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(alternate)) });
  await page.waitForFunction(() => document.querySelector('#score-title').textContent === 'A different show');
  assert.equal(Number(await page.locator('#seek').getAttribute('max')), 24);
  await seek(page, 15); await page.locator('#review summary').click(); await page.locator('#comment').fill('Compare the different arm heights.');
  await page.locator('#add-note').click();
  const [note] = await downloadJSON(page, page.locator('#save-notes'));
  assert.equal(note.seconds, 15); assert.equal(note.score, alternate.title); assert.equal(note.reference, 'score only');
  assert.ok(note.actions.length > 0);
  const markedScore = { ...alternate, notes: [{ at: 15, rating: 'Partial match', text: 'Compare the different arm heights.' }] };
  assert.deepEqual(await downloadJSON(page, page.locator('#save-score')), markedScore);
  await page.locator('#empty-draft').click();
  await page.locator('#spot-action').selectOption('hands-sway'); await page.locator('#spot-section').selectOption('right');
  await page.locator('#span').fill('3.5'); await page.locator('#attack').fill('0.5'); await page.locator('#release').fill('0.8');
  await page.locator('#spot').click();
  const spotted = JSON.parse(await page.locator('#editor').inputValue());
  assert.deepEqual(spotted.cues, [{ start: 15, end: 18.5, action: 'hands-sway', section: 'right', fadeIn: 0.5, fadeOut: 0.8 }]);
  assert.deepEqual(await downloadJSON(page, page.locator('#save-score')), markedScore, 'spotting a draft cue must not change the active take');
  await page.locator('#apply').click(); assert.equal(await position(page), 15);
  await seek(page, 16); assert.match(await page.locator('#layers').innerText(), /hands-sway · right/);
  assert.deepEqual(await downloadJSON(page, page.locator('#save-score')), spotted);
  assert.deepEqual(outside, []); assert.deepEqual(errors, []);
  await context.close();
  await checkLiveDesk(browser, url);
  console.log('All 11 passages played to the loop seam; passage repeats, pause/seek, spotted fades, score import and note export passed offline.');

  // This real, finite WebM is an original silent moving bar, never a published scene asset.
  const bytes = await readFile(new URL('../test/fixtures/clock.webm', import.meta.url));
  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  const native = await mobile.newPage(); native.on('pageerror', e => errors.push(e.message));
  await native.goto(url); await native.locator('#play:enabled').waitFor();
  await native.locator('#sources summary').click();
  await mobile.setOffline(true);
  await native.locator('#file').setInputFiles({ name: 'moving-bar.webm', mimeType: 'video/webm', buffer: bytes });
  await native.waitForFunction(() => document.querySelector('#score-title').textContent.includes('moving-bar.webm'));
  const video = native.locator('video');
  assert.ok(Math.abs(await video.evaluate(v => v.duration) - 4) < 0.01);
  assert.equal(Number(await native.locator('#seek').getAttribute('max')), 4);
  assert.ok(await native.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await checkOverlay(native, video);
  await video.evaluate(v => { v.currentTime = 2.8; });
  await native.waitForFunction(() => Math.abs(Number(document.querySelector('#seek').value) - 2.8) < 0.15);
  assert.equal(await native.locator('#passage-title').innerText(), 'Floor phrases');
  await native.locator('#speed').selectOption('1.5'); assert.equal(await video.evaluate(v => v.playbackRate), 1.5);
  await video.evaluate(v => v.addEventListener('ended', () => { v.dataset.endedAt = String(v.currentTime); }, { once: true }));
  await seek(native, 3.75); await native.locator('#play').click();
  await native.waitForFunction(() => { const v = document.querySelector('video'); return !v.paused && v.currentTime > 0.01 && v.currentTime < 1; });
  assert.ok(await video.evaluate(v => Number(v.dataset.endedAt) >= v.duration - 0.01), 'rewind must not get ahead of the actual EOF event');
  await native.locator('#play').click();
  const at = await video.evaluate(v => v.currentTime);
  await native.waitForFunction(t => Math.abs(Number(document.querySelector('#seek').value) - t) < 0.16, at);
  await native.locator('#repeat').selectOption('passage'); await seek(native, 1.55); await native.locator('#play').click();
  await native.waitForFunction(() => { const v = document.querySelector('video'); return !v.paused && v.currentTime > 0.83 && v.currentTime < 1.25; });
  await native.locator('#play').click();
  await native.locator('#repeat').selectOption('off'); await seek(native, 3.8); await native.locator('#play').click();
  await native.waitForFunction(() => document.querySelector('video').paused && Number(document.querySelector('#seek').value) > 3.95);
  await native.locator('#detach').click(); assert.equal(await video.count(), 0);
  await native.locator('#scripts summary').click(); await native.locator('#reference-score').click();
  await native.locator('#pairing').selectOption('keep');
  await native.locator('#file').setInputFiles({ name: 'another.webm', mimeType: 'video/webm', buffer: bytes });
  await native.waitForFunction(() => document.querySelector('#notice').textContent.includes('Different lengths'));
  assert.match(await native.locator('#score-title').innerText(), /HERÓP/);
  assert.equal(Number(await native.locator('#seek').getAttribute('max')), 4);
  await native.locator('#file').setInputFiles({ name: 'broken.mp4', mimeType: 'video/mp4', buffer: Buffer.from('not a video') });
  await native.waitForFunction(() => document.querySelector('#reference-badge').textContent === 'error');
  assert.ok(await native.locator('#play').isDisabled());
  await native.locator('#detach').click();
  await mobile.setOffline(false);
  // Test a directly playable remote URL without depending on somebody else's website in CI.
  const testURL = 'https://media.example.test/rehearsal.webm';
  await native.route(testURL, route => route.fulfill({ contentType: 'video/webm', body: bytes }));
  await native.locator('#pairing').selectOption('starter'); await native.locator('#url').fill(testURL);
  await native.locator('#load-url').click();
  await native.waitForFunction(() => document.querySelector('#score-title').textContent.includes('rehearsal.webm'));
  assert.equal(Number(await native.locator('#seek').getAttribute('max')), 4);
  await native.locator('#display-mode').selectOption('overlay');
  assert.equal(await native.locator('#source-screen #cast-layer').count(), 1);
  // An unavailable provider must not silently run a pretend synchronized reference clock.
  await native.route('https://www.youtube.com/iframe_api', route => route.abort());
  await native.route('https://www.youtube-nocookie.com/**', route => route.fulfill({ contentType: 'text/html', body: '<title>Unavailable test player</title>' }));
  await native.locator('#url').fill('https://www.youtube.com/watch?v=Tdpn-RTOT7c'); await native.locator('#load-url').click();
  await native.waitForFunction(() => document.querySelector('#reference-badge').textContent === 'error');
  assert.match(await native.locator('#notice').innerText(), /YouTube player API unavailable/);
  assert.equal(await native.locator('#display-mode').inputValue(), 'split');
  assert.ok(await native.locator('#display-mode option[value="overlay"]').evaluate(option => option.disabled));
  assert.equal(await native.locator('#source-screen #cast-layer').count(), 0, 'a YouTube embed must never be covered');
  await native.locator('#display-mode').selectOption('crowd');
  assert.equal(await native.locator('#media-host iframe').count(), 0, 'do not play a hidden YouTube reference');
  assert.ok(await native.locator('#play').isEnabled());
  assert.deepEqual(errors, []); await mobile.close();
  console.log('Actual file/URL media clock, mobile layout, native seeks, EOF loop/stop, mismatch and provider-error recovery passed.');
}

async function checkLiveDesk(browser, url) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  try {
    await page.clock.install({ time: new Date('2026-01-01T10:00:00Z') });
    await page.clock.pauseAt(new Date('2026-01-01T10:00:01Z'));
    await page.goto(url); await page.locator('#play:enabled').waitFor();
    assert.ok(await page.locator('#display-mode option[value="overlay"]').evaluate(option => option.disabled));
    await page.locator('#display-mode').selectOption('crowd');
    await seek(page, 63.15); await page.locator('#repeat').selectOption('passage');
    const loop = await page.locator('#loop-range').innerText();
    const handle = await page.locator('#cast').elementHandle();
    await page.locator('#room-fullscreen').focus(); await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.fullscreenElement?.id === 'performance');
    assert.ok(!await page.locator('#source-monitor').isVisible());
    await page.locator('#play').click(); await page.clock.fastForward(100);
    await page.locator('#tune-cue').click();
    const id = Number(await page.locator('#tune-target').inputValue());
    const time = await position(page), original = JSON.parse(await page.locator('#editor').inputValue());
    assert.equal(original.cues[id].action, 'release');
    const meter = page.locator('#layers meter[aria-label^="release · right"]');
    const before = await meter.evaluate(m => m.value);
    await page.locator('#halve-in').click();
    const edited = await downloadJSON(page, page.locator('#export-live'));
    const expected = structuredClone(original);
    expected.cues[id].fadeIn /= 2;
    assert.deepEqual(edited, expected); assert.deepEqual(JSON.parse(await page.locator('#editor').inputValue()), edited);
    assert.ok(await meter.evaluate(m => m.value) > before);
    assert.equal(await position(page), time); assert.equal(await page.locator('#loop-range').innerText(), loop);
    await page.getByLabel('Live fade-in fader').evaluate(e => { e.value = '0.225'; e.dispatchEvent(new Event('input', { bubbles: true })); });
    expected.cues[id].fadeIn = 0.225;
    assert.equal(await page.locator('#live-in').inputValue(), '0.225');
    assert.deepEqual(await downloadJSON(page, page.locator('#export-live')), expected);
    await page.locator('#live-out').fill('999'); await page.locator('#apply-live').click();
    assert.match(await page.locator('#tune-status').innerText(), /Not applied:.*fades/);
    assert.deepEqual(await downloadJSON(page, page.locator('#export-live')), expected);
    await page.locator('#live-out').fill('1.2'); await page.locator('#live-strength').fill('0.7'); await page.locator('#apply-live').click();
    expected.cues[id].fadeOut = 1.2; expected.cues[id].strength = 0.7;
    assert.deepEqual(await downloadJSON(page, page.locator('#export-live')), expected);
    assert.equal(await page.locator('#play').innerText(), 'Pause');
    await page.clock.fastForward(750);
    const mark = await position(page), musical = await page.locator('#beat-readout').innerText();
    assert.match(musical, /111.25 BPM · beat \d+\.\d\d/);
    await page.locator('#mark-note').click(); await page.clock.fastForward(1500);
    await page.locator('#comment').fill('Hold this rail accent'); await page.locator('#add-note').click();
    assert.ok((await position(page)) > mark + 1);
    const annotated = JSON.parse(await page.locator('#editor').inputValue());
    assert.ok(Math.abs(annotated.notes[0].at - mark) < 0.025);
    assert.equal(annotated.notes[0].text, 'Hold this rail accent');
    assert.deepEqual(await downloadJSON(page, page.locator('#export-noted')), annotated);
    const [observation] = await downloadJSON(page, page.locator('#save-notes'));
    assert.equal(observation.seconds, annotated.notes[0].at); assert.equal(observation.bpm, 111.25);
    assert.ok(Math.abs(observation.beat - (mark * 111.25 / 60 + 1)) < 0.05);
    await page.locator('#notes button').click();
    assert.equal(await page.locator('#play').innerText(), 'Play score');
    assert.ok(Math.abs(await position(page) - mark) < 0.025);
    assert.ok(await handle.evaluate(c => c === document.querySelector('#cast')));
    await page.evaluate(() => document.exitFullscreen()); await page.getByRole('button', { name: 'Full screen', exact: true }).waitFor();
    assert.ok(await page.locator('#room-fullscreen').evaluate(e => e === document.activeElement));

    await page.locator('#scripts summary').click(); await page.locator('#editor').fill('{"unfinished":');
    await page.locator('#tune-cue').click(); await page.locator('#halve-in').click();
    assert.match(await page.locator('#tune-status').innerText(), /unapplied JSON draft/);
    assert.equal(await page.locator('#editor').inputValue(), '{"unfinished":');
    assert.deepEqual(await downloadJSON(page, page.locator('#export-live')), annotated);
    await page.locator('#restore-draft').click();
    assert.deepEqual(JSON.parse(await page.locator('#editor').inputValue()), annotated);
    await page.locator('#score-file').setInputFiles({ name: 'take.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(annotated)) });
    await page.waitForFunction(() => document.querySelector('#time').textContent === '0:00.0');
    await page.locator('#review summary').click();
    assert.match(await page.locator('#notes').innerText(), /Hold this rail accent/);
    console.log('Crowd fullscreen: musical clock, uninterrupted live JSON edits, stamped notes, import/export and draft protection passed.');
  } finally { await page.close(); }
}

async function checkOverlay(page, video) {
  const select = page.locator('#display-mode'), layer = page.locator('#cast-layer');
  const originalVideo = await video.elementHandle(), originalCanvas = await page.locator('#cast').elementHandle();
  await page.getByRole('button', { name: 'Show video with crowd' }).click();
  assert.equal(await select.inputValue(), 'overlay'); await seek(page, 1.25);
  await page.waitForFunction(() => { const v = document.querySelector('video'); return v.paused && !v.seeking && v.readyState >= 2; });
  assert.ok(await page.locator('#crowd-only').isChecked());
  assert.equal(await layer.evaluate(e => getComputedStyle(e).backgroundColor), 'rgba(0, 0, 0, 0)');
  assert.ok(!await page.locator('.light-rig').isVisible());
  assert.equal(await video.evaluate(v => v.controls), false);
  await page.locator('#source-screen').scrollIntoViewIfNeeded();
  assert.ok(await layer.evaluate(e => {
    const a = e.getBoundingClientRect(), b = e.parentElement.getBoundingClientRect();
    return Math.abs(a.width / a.height - 4/3) < 0.01 && Math.abs(a.x + a.width / 2 - b.x - b.width / 2) < 1 &&
      Math.abs(a.y + a.height / 2 - b.y - b.height / 2) < 1 &&
      document.elementFromPoint(a.x + a.width / 2, a.y + a.height / 2)?.tagName === 'VIDEO';
  }), 'align to the contained video picture, not its black bars, and allow hit testing through the canvas');
  const photos = [];
  for (const percent of [0, 50, 100]) {
    await page.locator('#layer-opacity').evaluate((e, n) => { e.value = n; e.dispatchEvent(new Event('input', { bubbles: true })); }, String(percent));
    photos.push((await page.locator('#source-screen').screenshot()).toString('base64'));
  }
  await page.locator('#crowd-only').uncheck();
  photos.push((await page.locator('#source-screen').screenshot()).toString('base64'));
  const checks = await page.evaluate(async images => {
    const frames = await Promise.all(images.map(async image => {
      const img = new Image(); img.src = 'data:image/png;base64,' + image; await img.decode();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0); return ctx.getImageData(0, 0, c.width, c.height).data;
    }));
    const [base, half, full, stage] = frames;
    let drawn = 0, mixed = 0, transparent = 0;
    for (let i = 0; i < base.length; i += 4) {
      const rgb = [i, i + 1, i + 2], difference = Math.max(...rgb.map(k => Math.abs(full[k] - base[k])));
      if (difference > 24) {
        drawn++;
        if (rgb.every(k => Math.abs(half[k] - (base[k] + full[k]) / 2) < 4)) mixed++;
      } else if (difference === 0 && rgb.some(k => Math.abs(stage[k] - base[k]) > 24)) transparent++;
    }
    return { drawn, interpolated: mixed / drawn, transparent };
  }, photos);
  assert.ok(checks.drawn > 500 && checks.interpolated > 0.95 && checks.transparent > 500, JSON.stringify(checks));
  await page.locator('#crowd-only').check();
  await page.locator('#mute-reference').click(); assert.ok(await video.evaluate(v => v.muted));
  await page.locator('#room-fullscreen').click();
  await page.waitForFunction(() => document.fullscreenElement?.id === 'performance');
  await page.getByRole('button', { name: 'Show settings' }).click();
  assert.ok(await page.locator('#layer-opacity').isVisible());
  assert.ok(await originalVideo.evaluate(v => v === document.querySelector('#source-screen video')));
  await page.locator('#room-fullscreen').click();
  await page.waitForFunction(() => !document.fullscreenElement && !document.body.classList.contains('performance-view'));
  await page.evaluate(() => Object.defineProperty(document, 'fullscreenEnabled', { value: false, configurable: true }));
  await page.locator('#room-fullscreen').click(); await page.getByRole('button', { name: 'Exit full screen' }).waitFor();
  assert.match(await page.locator('#presentation-status').innerText(), /fills this tab/);
  assert.ok(await page.locator('#beat-readout').isVisible());
  const frame = await page.locator('#performance').boundingBox();
  assert.equal(Math.round(frame.width), 390); assert.equal(Math.round(frame.height), 844);
  await page.locator('#play').click(); await page.waitForFunction(() => document.querySelector('video').currentTime > 1.45);
  await page.locator('#play').click(); assert.ok(await video.evaluate(v => v.paused));
  await page.locator('#tune-cue').click();
  const at = await video.evaluate(v => v.currentTime);
  await page.locator('#halve-in').click(); assert.match(await page.locator('#tune-status').innerText(), /active score JSON/);
  assert.ok(Math.abs(await video.evaluate(v => v.currentTime) - at) < 0.04);
  for (const viewport of [{ width: 844, height: 390 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await page.waitForFunction(() => {
      const rect = id => document.getElementById(id).getBoundingClientRect();
      const screen = document.getElementById('source-screen'), video = screen.querySelector('video');
      const fittedHeight = Math.min(screen.clientHeight, screen.clientWidth * video.videoHeight / video.videoWidth);
      return Math.abs(rect('cast-layer').height - fittedHeight) < 1 && rect('cast-layer').height >= 100 &&
        ['cast-layer', 'room-fullscreen', 'beat-readout', 'play'].every(id => {
        const r = rect(id); return r.top >= -1 && r.bottom <= innerHeight + 1;
      });
    }).catch(async error => {
      const bounds = await page.evaluate(() => Object.fromEntries(
        ['performance', 'source-screen', 'cast-layer', 'room-fullscreen', 'beat-readout', 'play'].map(id => {
          const el = document.getElementById(id), r = el.getBoundingClientRect();
          return [id, { top: r.top, bottom: r.bottom, height: r.height, scroll: el.scrollTop }];
        })));
      throw new Error(`Controls or picture outside ${viewport.width}x${viewport.height}: ${JSON.stringify(bounds)}`, { cause: error });
    });
  }
  await video.evaluate(v => {
    v.dataset.unexpectedSeek = 'no';
    v.addEventListener('seeking', () => { v.dataset.unexpectedSeek = 'yes'; }, { once: true });
  });
  await page.locator('#play').click();
  await page.waitForFunction(t => document.querySelector('video').currentTime > t + 0.05, at);
  await page.locator('#halve-in').click();
  assert.ok(await video.evaluate(v => !v.paused && v.dataset.unexpectedSeek === 'no'));
  await page.locator('#play').click();
  await page.locator('#tune-cue').click(); await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Full screen', exact: true }).waitFor();
  await select.selectOption('split');
  assert.ok(await originalVideo.evaluate(v => v === document.querySelector('video') && v.controls));
  assert.ok(await originalCanvas.evaluate(c => c === document.querySelector('#cast-screen canvas')));
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  console.log('Real-video overlay: transparent pixels, 50% blend, crowd-only/scenic modes, letterboxing, fullscreen ticker, live edit and player identity passed.');
}
