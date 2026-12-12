import test from 'node:test';
import assert from 'node:assert/strict';
import { applyCue, makeAudience, pose, resting } from '../docs/crowd/model.js';
import { getPreset } from '../docs/crowd/presets.js';

test('a held or cancelled call never releases itself, and a release is consumed once', () => {
  const scene = getPreset('your-turn'), people = makeAudience(41);
  const held = applyCue(resting, 'call', 1);
  assert.equal(applyCue(resting, 'release', 0), resting);
  for (const beat of [1, 5, 65]) assert.ok(people.every(p => pose(p, scene, held, beat).lift === 0));
  const cancelled = applyCue(held, 'settle', 65);
  assert.equal(applyCue(cancelled, 'release', 66), cancelled);
  const released = applyCue(held, 'release', 65.2);
  assert.equal(released.releaseBeat, 66);
  assert.equal(applyCue(released, 'release', 70), released);
});

test('leaders and neighbors in the addressed section enter separately, then settle', () => {
  const people = makeAudience(41), scene = getPreset('your-turn');
  const released = applyCue(applyCue(resting, 'call', 0), 'release', 4.1);
  const active = beat => people.filter(p => pose(p, scene, released, beat).lift > 0);
  assert.equal(active(4.99).length, 0);
  const early = active(5.2), later = active(5.9);
  assert.ok(early.length > 0 && later.length > early.length);
  assert.ok(later.every(p => !p.watcher && p.section === 'left'));
  assert.ok(people.some(p => p.watcher && p.section === 'left'));
  assert.equal(active(10).length, 0);
});

test('the same seed keeps the cast while alternate presets change the movement and target', () => {
  const people = makeAudience(10);
  assert.deepEqual(makeAudience(10), people);
  const state = applyCue(applyCue(resting, 'call', 0), 'release', 1);
  const entrance = getPreset('the-entrance'), pump = getPreset('catch-the-beat');
  assert.ok(people.some(p => pose(p, entrance, state, 2.5).quiet && pose(p, entrance, state, 2.5).lift > 0));
  assert.ok(people.filter(p => p.section !== 'center').every(p => pose(p, entrance, state, 2.5).lift === 0));
  assert.ok(people.some(p => pose(p, pump, state, 2.5).jump > 0));
  assert.throws(() => getPreset('not-a-preset'), /Unknown crowd preset/);
});
