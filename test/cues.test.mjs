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

test('a narrow wave rises and falls in position order, reflecting at both ends at the chosen pace', () => {
  const scene = getPreset('the-entrance'), lead = makeAudience(41)[0];
  const positions = [0, 0.25, 0.5, 0.75, 1];
  for (const pace of [2, 4, 8]) {
    const state = applyCue(resting, 'wave', 2.2, { beatsPerCrossing: pace });
    const tallest = beat => positions.filter(x => {
      const p = pose({ ...lead, x }, scene, state, beat);
      return p.gesture === 'wave' && p.lift > 0.95 && p.jump > 0;
    });
    assert.deepEqual(tallest(2.99), []);
    const route = [0, 0.25, 0.5, 0.75, 1, 0.75, 0.5, 0.25, 0, 0.25];
    route.forEach((x, i) => assert.deepEqual(tallest(3 + i * pace / 4), [x]));
    assert.equal(pose({ ...lead, x: 1, watcher: true }, scene, state, 3 + pace).lift, 0);
    assert.equal(pose({ ...lead, x: 1 }, scene, state, 3).lift, 0);
  }
});

test('retiming keeps a returning crest in place and preserves its direction', () => {
  const scene = getPreset('your-turn'), person = makeAudience(41)[0];
  const wave = applyCue(resting, 'wave', 0);
  const slow = applyCue(wave, 'wave', 5, { beatsPerCrossing: 8 });
  const height = (state, x, beat) => pose({ ...person, x }, scene, state, beat).lift;
  assert.equal(height(wave, 0.75, 5), height(slow, 0.75, 5));
  assert.equal(height(slow, 0.625, 6), 1);
  assert.equal(height(slow, 0, 11), 1);
  assert.equal(applyCue(slow, 'wave', 11, { beatsPerCrossing: 8 }), slow);
  for (const bad of [0, 1, 17, NaN, Infinity, '4']) {
    assert.throws(() => applyCue(wave, 'wave', 5, { beatsPerCrossing: bad }), /pace/);
  }
});

test('a directional chant hands off after four beats; listeners, center and watchers never mouth the active phrase', () => {
  const scene = getPreset('your-turn'), people = makeAudience(41);
  for (const lead of ['left', 'right']) {
    const state = applyCue(resting, 'chant', 2.3, { from: lead });
    const other = lead === 'left' ? 'right' : 'left';
    const active = beat => people.filter(p => pose(p, scene, state, beat).gesture === 'chant');
    assert.equal(active(2.99).length, 0);
    for (const [beat, sender] of [[3.3, lead], [6.99, lead], [7, other], [7.3, other], [10.99, other]]) {
      assert.deepEqual(active(beat), people.filter(p => !p.watcher && p.section === sender));
      for (const person of people) {
        const p = pose(person, scene, state, beat);
        assert.equal(p.facing, { left: 1, right: -1, center: 0 }[person.section]);
        if (p.gesture !== 'chant') assert.equal(p.mouth, 0);
        else if (beat === 3.3 || beat === 7.3) assert.ok(p.mouth > 0.8);
      }
    }
    assert.ok(people.every(p => pose(p, scene, state, 11).facing === 0));
  }
  assert.throws(() => applyCue(resting, 'chant', 3, { from: 'center' }), /lead/);
});

test('group cues replace a pending call and can be interrupted without reviving it', () => {
  const people = makeAudience(13), scene = getPreset('your-turn');
  const wave = applyCue(applyCue(resting, 'call', 0), 'wave', 1);
  assert.equal(applyCue(wave, 'release', 2), wave);
  const chant = applyCue(wave, 'chant', 2);
  assert.ok(people.some(p => pose(p, scene, chant, 2.3).gesture === 'chant'));
  assert.ok(people.every(p => pose(p, scene, chant, 2.3).gesture !== 'wave'));
  for (const active of [wave, chant]) {
    for (const stop of ['settle', 'call']) {
      const next = applyCue(active, stop, 3);
      assert.ok(people.every(p => pose(p, scene, next, 4).gesture === null));
      assert.equal(next.listening, stop === 'call');
    }
  }
});
