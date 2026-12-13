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

test('the wave still visits each section in order, but takes longer to travel back', () => {
  const scene = getPreset('the-entrance'), people = makeAudience(41);
  for (const pace of [2, 4, 8]) {
    const state = applyCue(resting, 'wave', 2.2, { beatsPerCrossing: pace });
    const peaks = Array.from({ length: 10 }, () => ({ out: 0, back: 0, outAt: 0, backAt: 0 }));
    assert.ok(people.every(p => pose(p, scene, state, 2.99).lift === 0));
    for (let tick = 0; tick <= 285; tick++) {
      const sums = Array(10).fill(0), elapsed = tick / 100;
      for (const person of people) sums[Math.floor(person.x * 10)] += pose(person, scene, state, 3 + elapsed * pace).lift;
      const leg = elapsed < 1.35 ? 'out' : 'back';
      sums.forEach((v, i) => {
        if (v > peaks[i][leg]) { peaks[i][leg] = v; peaks[i][leg + 'At'] = elapsed * pace; }
      });
    }
    const [left, middle, right] = [peaks[2], peaks[5], peaks[7]];
    assert.ok(left.outAt < middle.outAt && middle.outAt < right.outAt);
    assert.ok(right.backAt < middle.backAt && middle.backAt < left.backAt);
    assert.ok(left.backAt - right.backAt > (right.outAt - left.outAt) * 1.25);
    assert.ok([left, middle, right].every(p => p.out > 1 && p.back > 1));
    assert.ok(people.some(p => p.section === 'right' && pose(p, scene, state, 3 + 3.8 * pace).lift > 0));
  }
});

test('neighboring seats vary their hands, height and pickup; fewer notice the rebound', () => {
  const scene = getPreset('your-turn'), wave = applyCue(resting, 'wave', 0);
  // Place the probes at one position to distinguish individual reactions from travel time.
  const people = makeAudience(41).map(p => ({ ...p, x: 0.8 }));
  function sample(start, end) {
    return people.map(person => {
      let left = 0, right = 0, first = null;
      for (let t = start; t <= end; t += 0.02) {
        const p = pose(person, scene, wave, t);
        left = Math.max(left, p.leftLift); right = Math.max(right, p.rightLift);
        if (p.lift > 0.1 && first === null) first = t;
      }
      return { hands: Number(left > 0.1) + 2 * Number(right > 0.1), height: Math.max(left, right), first };
    });
  }
  const out = sample(3, 5.2), back = sample(5.6, 9.2), next = sample(14.2, 16.4);
  const raised = pass => pass.filter(p => p.hands);
  const spread = times => Math.max(...times) - Math.min(...times);
  assert.deepEqual(new Set(back.map(p => p.hands)), new Set([0, 1, 2, 3]));
  assert.ok(raised(back).length < raised(out).length * 0.9);
  assert.ok(out.some((p, i) => p.hands && !back[i].hands) && out.some((p, i) => !p.hands && back[i].hands));
  assert.ok(raised(back).some(p => p.height < 0.7) && raised(back).some(p => p.height > 0.95));
  assert.ok(spread(raised(back).map(p => p.first)) > spread(raised(out).map(p => p.first)) + 0.2);
  assert.ok(out.some((p, i) => p.hands !== next[i].hands), 'the next outward pass is a new take');
  assert.ok(people.every((p, i) => !p.watcher || !(out[i].hands || back[i].hands)));
  assert.deepEqual(sample(5.6, 9.2), back, 'the same take is stable on replay');
});

test('retiming a return preserves the cast, both arm heights, and direction of travel', () => {
  const scene = getPreset('your-turn'), people = makeAudience(41);
  const wave = applyCue(resting, 'wave', 0);
  const slow = applyCue(wave, 'wave', 8, { beatsPerCrossing: 8 });
  assert.ok(people.some(person => pose(person, scene, wave, 8).lift > 0.4));
  for (const dt of [0, 0.5, 1.25]) {
    for (const person of people) {
      const a = pose(person, scene, wave, 8 + dt), b = pose(person, scene, slow, 8 + 2 * dt);
      assert.equal(a.leftLift, b.leftLift); assert.equal(a.rightLift, b.rightLift);
    }
  }
  assert.equal(applyCue(slow, 'wave', 9, { beatsPerCrossing: 8 }), slow);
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
