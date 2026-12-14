import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { compileBank } from '../docs/pad/bank.js';
import { createMixer } from '../docs/pad/mixer.js';
import { compileScore, scoreFrame, scoreRig } from '../docs/crowd/score.js';
import { makeAudience } from '../docs/crowd/model.js';
import { createPadBroker } from '../tools/pad-broker.mjs';

const json = async name => JSON.parse(await readFile(new URL(name, import.meta.url), 'utf8'));
const manifest = await json('../docs/pad/bank.json'), source = await json('../docs/scores/herop.json');
const bank = await compileBank(manifest, source);
const scene = compileScore({ ...source, cues: [], tempo: [{ at: 0, bpm: 120 }, { at: 3, bpm: 90 }, { at: 6, bpm: null }] });
const at = (t, playing = true) => ({ ...scoreFrame(scene, t), seed: scene.seed, playing });
function intent(mix, clock, lane = 0, fields = {}) {
  const { run, epoch, seq, pack } = mix.snapshot(clock);
  return { wire: 1, type: 'lane.set', run, epoch, seq: seq + 1, pack, lane, clip: bank.pads[lane].id,
    mode: 'loop', gain: 1, grid: 'nextBeat', ...fields };
}

test('the local pad pack pins the score cue action and changes identity when a preset is edited', async () => {
  const changed = structuredClone(source); changed.cues[13].strength = 0.71;
  assert.notEqual((await compileBank(manifest, changed)).digest, bank.digest);
  changed.cues.splice(13, 1);
  await assert.rejects(compileBank(manifest, changed), /match an independent/);
});

test('two latched pads use the host beat, share one cast and release independently across a tempo change', () => {
  const m = createMixer(bank);
  m.apply(intent(m, at(.12)), at(.12)); m.apply(intent(m, at(.25), 1), at(.25));
  assert.deepEqual(m.snapshot(at(.49)).lanes.map(l => [l.status,l.anchor]), [['queued',1],['queued',1]]);
  assert.equal(m.mix(at(.49)).layers.length, 0);
  const full = m.mix(at(3.2));
  assert.deepEqual(full.layers.map(l => l.lane), [0,1]);
  assert.equal(full.layers[1].beat, at(3.2).beat - 1);
  const people = makeAudience(scene.seed);
  const high = p => { const r = scoreRig(p, full); return r.hands.every(h => h[1] > r.head[1]); };
  assert.ok(people.filter(high).length > 3); assert.ok(people.filter(high).every(p => p.section === 'left'));
  m.apply(intent(m, at(3.25), 1, { gain: .5 }), at(3.25));
  assert.equal(m.snapshot(at(3.25)).lanes[1].anchor, 1); assert.equal(m.mix(at(3.25)).layers[1].weight, .5);
  m.apply(intent(m, at(3.3), 0, { mode: 'off' }), at(3.3));
  assert.deepEqual(m.snapshot(at(4)).lanes.map(l => l.status), ['releasing','playing']);
  const held = m.mix(at(4, false));
  assert.deepEqual(m.mix(at(4, false)), held, 'pause or buffering cannot advance a pad');
  assert.ok(held.layers[0].weight < full.layers[0].weight);
  assert.deepEqual(m.snapshot(at(6.5)).lanes.map(l => [l.clip,l.anchor]), [['left-claps',1]]);
  assert.equal(m.mix(at(6.3)).layers[0].beat, m.mix(at(6.8)).layers[0].beat, 'an unmetered passage holds phase');
});

test('invalid, duplicate, stale and unmetered launches leave state intact; explicit quiet Now and stop still work', () => {
  const m = createMixer(bank), clock = at(.3), first = intent(m, clock);
  m.apply(first, clock);
  const saved = m.snapshot(clock);
  for (const bad of [first, ...[{ gain: 5 }, { gain: NaN }, { lane: 8 }, { clip: 'another-pad' },
    { epoch: saved.epoch + 1 }, { pack: 'old' }, { run: 'other' }, { url: 'unexpected' }].map(f => intent(m, clock, 0, f))]) {
    assert.throws(() => m.apply(bad, clock)); assert.deepEqual(m.snapshot(clock), saved);
  }
  m.reset(); assert.throws(() => m.apply(first, clock), /Take/);
  for (const grid of ['now','nextBeat']) assert.throws(() => m.apply(intent(m, at(6), 1, { grid }), at(6)), /Unmetered/);
  m.apply(intent(m, at(6), 7, { grid: 'now' }), at(6));
  assert.ok(m.mix(at(7)).layers[0].weight > 0);
  const { run, epoch, seq, pack } = m.snapshot(at(7));
  m.apply({ wire: 1, type: 'pads.stop', run, epoch, seq: seq + 1, pack }, at(7));
  assert.equal(m.mix(at(7)).layers.length, 0);
});

test('rendezvous binds the page origin, expires and consumes invitations, and releases a single answer only to the host', async t => {
  const origin = 'http://localhost:4173'; let time = 0;
  const server = createPadBroker({ origins: [origin], now: () => time });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const request = (path, body, who = origin) => fetch(`http://127.0.0.1:${server.address().port}/${path}`, {
    method: 'POST', headers: { origin: who, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const offer = 'v=0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\n';
  assert.equal((await request('invite', { offer }, 'https://other.invalid')).status, 403);
  const expired = await (await request('invite', { offer })).json();
  time += 120_001; assert.equal((await request('claim', { code: expired.code })).status, 404);
  const { code, ticket } = await (await request('invite', { offer })).json();
  const guest = await (await request('claim', { code })).json();
  assert.equal(guest.offer, offer); assert.notEqual(guest.ticket, ticket);
  assert.equal((await request('claim', { code })).status, 403);
  assert.equal((await request('poll', { code, ticket: guest.ticket })).status, 403);
  assert.deepEqual(await (await request('poll', { code, ticket })).json(), { answer: null });
  assert.equal((await request('answer', { code, ticket: guest.ticket, answer: offer })).status, 200);
  assert.deepEqual(await (await request('poll', { code, ticket })).json(), { answer: offer });
  assert.equal((await request('poll', { code, ticket })).status, 404);
  const cancelled = await (await request('invite', { offer })).json();
  assert.equal((await request('cancel', cancelled)).status, 200);
  assert.equal((await request('claim', { code: cancelled.code })).status, 404);
});
