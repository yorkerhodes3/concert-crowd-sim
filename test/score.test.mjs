import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeAudience } from '../docs/crowd/model.js';
import { compileScore, scoreActions, scoreFrame, scoreRig, starterScore } from '../docs/crowd/score.js';
import { stagePoint } from '../docs/crowd/rig.js';
import { parseReference } from '../docs/compare/reference.js';

const concert = compileScore(JSON.parse(readFileSync(new URL('../docs/scores/herop.json', import.meta.url), 'utf8')));
const people = makeAudience(concert.seed);
const scene = (cues, extra = {}) => ({ version: 1, title: 'Rehearsal', duration: 12, seed: 8,
  tempo: [{ at: 0, bpm: 120 }], chapters: [{ at: 0, title: 'Opening' }], cues, ...extra });
const distance = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

test('one continuous HERÓP score covers the exact edit, with an independently held and released section', () => {
  assert.equal(concert.duration, 147.901);
  for (let t = 0.1; t < concert.duration; t += 0.25) {
    const f = scoreFrame(concert, t);
    assert.ok(f.chapter.at <= t && f.layers.some(l => l.weight > 0));
    assert.equal(f.layers.some(l => l.cue.action === 'spin'), false);
  }
  const actions = t => scoreFrame(concert, t).layers.map(l => `${l.cue.section}/${l.cue.action}`);
  assert.ok(actions(18.3).includes('all/fist-pump'));
  assert.ok(actions(62.5).includes('right/call') && !actions(62.5).includes('right/release'));
  assert.ok(actions(63.5).includes('right/release'));
  assert.ok(actions(142).includes('all/hands-sway'));
  const end = scoreFrame(concert, concert.duration), start = scoreFrame(concert, 0);
  for (const p of people) {
    const r = scoreRig(p, end), l = scoreRig(p, start);
    for (const i of [0, 1]) assert.ok(distance(stagePoint(r, r.hands[i]), stagePoint(l, l.hands[i])) < 1e-8, 'no cut in bodies at the loop seam');
  }
});

test('fades overlap at real times and keep fixed arm lengths through the actual handoff', () => {
  const score = compileScore(scene([
    { start: 0, end: 6, action: 'hands-sway', fadeIn: 1, fadeOut: 2 },
    { start: 4, end: 9, action: 'overhead-clap', fadeIn: 2, fadeOut: 1 },
  ]));
  assert.deepEqual(scoreFrame(score, 5).layers.map(l => l.weight), [0.5, 0.5]);
  const p = people.find(p => !p.watcher);
  for (let t = 3.9; t < 6.1; t += 0.01) {
    const r = scoreRig(p, scoreFrame(score, t)), next = scoreRig(p, scoreFrame(score, t + 0.001));
    for (const i of [0, 1]) {
      assert.ok(Math.abs(distance(r.shoulders[i], r.elbows[i]) - p.upperArm) < 1e-7);
      assert.ok(Math.abs(distance(r.elbows[i], r.hands[i]) - p.forearm) < 1e-7);
      assert.ok(distance(r.hands[i], next.hands[i]) < 0.012, 'no wrist teleport at entrance or exit');
    }
  }
  assert.deepEqual(scoreFrame(score, 9.1).layers, []);
});

test('no actor teleports at any authored entrance or exit in the full reference edit', () => {
  const boundaries = new Set(concert.cues.flatMap(c => [c.start, c.end]));
  for (const t of boundaries) {
    const a = scoreFrame(concert, t - 0.0005), b = scoreFrame(concert, t + 0.0005);
    for (const p of people) {
      const before = scoreRig(p, a), after = scoreRig(p, b);
      assert.ok(distance(before.root, after.root) < 0.004);
      for (const i of [0, 1]) {
        assert.ok(distance(stagePoint(before, before.hands[i]), stagePoint(after, after.hands[i])) < 0.014,
          `wrist discontinuity at ${t}s for seat ${p.id}`);
      }
    }
  }
});

test('a seeking or looping host reproduces the cast, section masks and poses without event history', () => {
  const score = compileScore(scene([{ start: 1, end: 10, action: 'fist-pump', section: 'right', share: 0.55 }]));
  const first = scoreFrame(score, 4), late = scoreFrame(score, 8);
  const joined = people.filter(p => scoreRig(p, first).grip.some(g => g > 0.9));
  assert.ok(joined.length > 4 && joined.length < people.filter(p => p.section === 'right').length);
  assert.ok(joined.every(p => p.section === 'right' && !p.watcher));
  assert.deepEqual(people.filter(p => scoreRig(p, late).grip.some(g => g > 0.9)), joined);
  const earlier = joined.map(p => scoreRig(p, first));
  for (const t of [9.5, 0, 7.25, 4]) scoreFrame(score, t);
  assert.deepEqual(joined.map(p => scoreRig(p, scoreFrame(score, 4))), earlier);
});

test('body groove does not pull clapping palms below the head; row direction and local phase stay independent', () => {
  const score = compileScore(scene([
    { start: 0, end: 12, action: 'groove' }, { start: 0, end: 12, action: 'overhead-clap', row: 3 },
  ]));
  const people = makeAudience(score.seed);
  for (const p of people.filter(p => !p.watcher)) {
    const r = scoreRig(p, scoreFrame(score, 4));
    if (p.row === 3) assert.ok(r.hands.every(h => h[1] > r.head[1] + p.build * 0.13));
    else assert.ok(r.hands.every(h => h[1] < r.shoulders[0][1]));
  }
  const phase = n => compileScore(scene([{ start: 0, end: 12, action: 'fist-pump', phase: n }]));
  const p = people.find(p => !p.watcher);
  const a = scoreRig(p, scoreFrame(phase(0), 4)), b = scoreRig(p, scoreFrame(phase(0.5), 4));
  assert.ok(distance(a.hands[p.hand > 0 ? 1 : 0], b.hands[p.hand > 0 ? 1 : 0]) > 0.15);
});

test('tempo changes and explicit anchors are media-time based; unmetered intervals hold phase', () => {
  const score = compileScore(scene([], { tempo: [
    { at: 0, bpm: 96, beat: -0.4 }, { at: 5.25, bpm: 120 }, { at: 8, bpm: null }, { at: 10, bpm: 120, beat: 18 },
  ] }));
  for (const [t, beat] of [[0.25, 0], [5.25, 8], [5.75, 9], [8.7, 13.5], [10, 18], [10.5, 19]]) {
    assert.ok(Math.abs(scoreFrame(score, t).beat - beat) < 1e-10);
  }
});

test('scripted settle cancels an outstanding call and lowers prior gestures without reviving them', () => {
  const cues = [{ start: 0, end: 12, action: 'hands-sway' }, { start: 0, end: 8, action: 'call', section: 'right' },
    { start: 4, end: 7, action: 'settle', fadeIn: 2, fadeOut: 1 }];
  const score = compileScore(scene(cues));
  assert.equal(scoreFrame(score, 5).layers.find(l => l.cue.action === 'hands-sway').weight, 0.5);
  assert.equal(scoreFrame(score, 9).layers.length, 0);
  assert.throws(() => compileScore(scene([...cues, { start: 7, end: 11, action: 'release', section: 'right' }])), /unconsumed/);
});

test('the alternate script fits a different finite edit and exercises the complete cue vocabulary', () => {
  const score = compileScore(starterScore(71.37, 'Another concert'));
  assert.deepEqual(new Set(score.cues.map(c => c.action)), new Set(scoreActions));
  assert.equal(Math.max(...score.cues.map(c => c.end)), 71.37);
  const people = makeAudience(score.seed);
  for (let t = 0; t <= score.duration; t += 0.13) {
    const frame = scoreFrame(score, t);
    for (const p of [people[0], people[32], people[73]]) {
      const rig = scoreRig(p, frame);
      assert.ok([rig.heading, ...rig.root, ...rig.hands.flat(), ...rig.grip].every(Number.isFinite));
    }
  }
});

test('reject invalid scripts rather than substituting a gesture or manufacturing a reply', () => {
  for (const [cue, reason] of [
    [{ action: 'release' }, /unconsumed call/], [{ action: 'boogie' }, /unknown action/],
    [{ action: 'jump', fadeOut: 9 }, /fades/], [{ action: 'wave', options: { beatsPerCrossing: 0 } }, /pace/],
    [{ action: 'follow', options: { target: { x: 0, z: 'up' } } }, /finite/],
    [{ action: 'chant', options: { from: 'middle' } }, /lead/], [{ action: 'jump', probability: 2 }, /Unknown/],
  ]) assert.throws(() => compileScore(scene([{ start: 0, end: 6, ...cue }])), reason);
  assert.throws(() => compileScore(scene([], { tempo: [{ at: 1, bpm: 120 }] })), /start at zero/);
  assert.throws(() => compileScore(scene([], { tempo: [{ at: 0, bpm: 0 }] })), /BPM/);
  assert.throws(() => compileScore(scene([], { duration: Infinity })), /duration/);
  assert.throws(() => compileScore(scene([{ start: 0, end: 2, action: 'call', section: 'left' },
    { start: 1, end: 3, action: 'release', section: 'right' }])), /unconsumed call/);
});

test('only explicit HTTPS media or recognized individual YouTube URLs become external references', () => {
  assert.equal(parseReference('https://youtu.be/Tdpn-RTOT7c?t=60').id, 'Tdpn-RTOT7c');
  assert.equal(parseReference('https://www.youtube.com/watch?v=Tdpn-RTOT7c&list=mix').id, 'Tdpn-RTOT7c');
  assert.equal(parseReference('https://example.org/concert.mp4').kind, 'url');
  for (const url of ['javascript:alert(1)', 'file:///local.mov', 'https://user:pw@example.org/a', 'https://youtube.com/playlist?list=x']) {
    assert.throws(() => parseReference(url));
  }
});

test('score notes round-trip at edit-relative times without changing playback or accepting out-of-range marks', () => {
  const raw = scene([{ start: 2, end: 5, action: 'fist-pump' }]);
  const notes = [{ at: 2.701, text: 'Start lifting here', rating: 'Partial match' }, { at: 12, text: 'End of edit' }];
  const annotated = compileScore(JSON.parse(JSON.stringify({ ...raw, notes })));
  assert.deepEqual(annotated.notes, notes);
  assert.deepEqual(scoreFrame(annotated, 2.701), scoreFrame(compileScore(raw), 2.701));
  for (const bad of [{ at: -1, text: 'early' }, { at: 12.01, text: 'late' }, { at: 1, text: ' ' },
    { at: 1, text: 'x'.repeat(401) }, { at: 1, text: 'ok', source: 'not a score field' }]) {
    assert.throws(() => compileScore({ ...raw, notes: [bad] }), /note/);
  }
});
