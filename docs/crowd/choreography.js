// SPDX-License-Identifier: MIT
import { passRoll } from './group-cues.js';
import { articulate, floorWidth, middleZ, rowGap, standing } from './rig.js';

const tau = 2 * Math.PI;
const mix = (a, b, t) => a + (b - a) * t;
function ease(value) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}
const lag = p => 0.035 + 0.16 * p.delay + 0.06 * p.accent;
const sideIndex = p => p.hand > 0 ? 1 : 0;

function sway(p, t, a) {
  const sweep = Math.sin(t * tau / 4 + 0.18 * Math.sin(t * 0.65 + p.phase));
  a.lean = sweep * (0.08 + 0.08 * p.accent);
  for (const [i, side] of [-1, 1].entries()) {
    if (i !== sideIndex(p) && p.accent < 0.22) continue;
    a.wrists[i] = [side * 0.15 + sweep * (0.38 + 0.22 * p.accent),
      0.80 + 0.09 * Math.cos(t * tau / 4 + p.phase / 5 + side * 0.13), 0.12 + 0.05 * Math.sin(p.phase)];
  }
}

function pump(p, t, a) {
  const hit = (1 + Math.cos(tau * (t + 0.03 * Math.sin(t + p.phase)))) / 2;
  a.wrists[sideIndex(p)] = [p.hand * (0.10 + 0.20 * hit), 0.08 + 0.72 * hit, 0.30 - 0.15 * hit];
  a.fists[sideIndex(p)] = true;
  a.dip = 0.07 * (1 - hit);
}

function jump(p, t, a) {
  const stride = p.accent < 0.25 ? 2 : 1;
  const cycle = Math.max(0, t / stride + 0.025 * Math.sin(t * 0.66 + p.phase)) % 1;
  const air = (cycle - 0.17) / 0.59;
  if (air > 0 && air < 1) a.lift = 4 * air * (1 - air) * (0.24 + 0.30 * p.accent);
  else a.dip = 0.16 * Math.sin(Math.PI * (cycle < 0.17 ? cycle / 0.17 : (cycle - 0.76) / 0.24));
  for (const [i, side] of [-1, 1].entries()) a.wrists[i] = [side * 0.38, -0.40 + 1.8 * a.lift, 0.23];
}

function spin(p, t, a) {
  const phrase = Math.floor(t / 4), bits = passRoll(p.waveSeed, phrase + 101);
  if ((bits & 255) >= 90) return;
  const step = t % 4 - ((bits >>> 8) % 3);
  if (step < 0 || step >= 1.8) return;
  const turn = ease(step / 1.8);
  a.heading = (bits & 0x800 ? 1 : -1) * tau * turn;
  a.dx = 0.10 * Math.sin(a.heading); a.dz = 0.07 * (1 - Math.cos(a.heading));
  for (const [i, side] of [-1, 1].entries()) {
    const open = Math.sin(Math.PI * turn);
    a.wrists[i] = [side * (0.14 + 0.65 * open), -0.91 + 0.59 * open, 0.10];
  }
}

function clap(p, t, a) {
  const open = (1 - Math.cos(tau * t)) / 2, reach = p.upperArm + p.forearm;
  for (const [i, side] of [-1, 1].entries()) {
    // Both palms target the same centerline above the crown, regardless of arm length.
    a.wrists[i] = [side * (0.015 + 0.29 * open - 0.19), 0.46 - 0.055 * open, 0.13]
      .map(v => v * p.build / reach);
  }
}

function follow(p, t, a, frame) {
  const f = focusAt(frame.cue, frame.beat - lag(p));
  const angle = Math.atan2(f.x - (1 - f.parallel) * p.home[0], f.z - (1 - f.parallel) * p.home[2]);
  a.heading = angle * (0.52 + 0.10 * p.accent);
  if (p.watcher) return;
  for (const [i, side] of [-1, 1].entries()) {
    if (i !== sideIndex(p) && p.accent < 0.5) continue;
    const reach = 0.67 + 0.10 * p.accent;
    a.wrists[i] = [side * 0.10 + reach * Math.sin(angle - a.heading),
      0.68 + 0.07 * Math.sin(t + p.phase), reach * Math.cos(angle - a.heading)];
  }
}

function dance(p, t, a) {
  const pocketX = (Math.floor(p.x * 4) + 0.5) * floorWidth / 4 - floorWidth / 2;
  const squeeze = (1 - Math.cos(tau * t / 8)) / 2;
  const dx = pocketX - p.home[0], dz = middleZ - p.home[2];
  a.dx = dx * 0.54 * squeeze; a.dz = dz * 0.54 * squeeze;
  a.heading = Math.atan2(dx, dz) * 0.72 * squeeze;
  a.dip = 0.055 * (1 - Math.cos(tau * t));
}

function observe(p, t, a, frame) {
  const f = frame.focus;
  const dx = f.x - p.home[0], dz = f.z - p.home[2], distance = Math.hypot(dx, dz);
  const interest = ease(1 - distance / 6);
  if (interest === 0 || distance < 1e-6) return;
  const noticed = t - distance * 0.19;
  a.heading = Math.atan2(dx, dz) * ease(noticed / 0.75) * ease((6 - distance) / 1.5);
  if (p.watcher) return;
  const step = Math.min(1.6, Math.max(0, distance - 1.1)) * interest * ease((noticed - 0.75) / 2);
  a.dx = Math.max(-floorWidth / 2 - p.home[0], Math.min(floorWidth / 2 - p.home[0], dx / distance * step));
  a.dz = Math.max(-3 * rowGap - p.home[2], Math.min(-p.home[2], dz / distance * step));
}

export const motions = {
  'hands-sway': { label: 'Hands up and sway', hint: 'Look along the skyline: the hands sweep together, but some wrists arrive later and lower.', sample: sway },
  'fist-pump': { label: 'Bent-elbow fist pumps', hint: 'Watch one fist drive out and draw back beside the face. The opposite arm stays low.', sample: pump },
  jump: { label: 'Jump to the beat', hint: 'Use the raised view to see a dip, a takeoff and a landing. Some spectators skip alternate beats.', sample: jump },
  spin: { label: 'Scattered spins', hint: 'Look for faces briefly appearing in the rear view. A different pocket gets a chance to turn on each phrase.', sample: spin },
  'overhead-clap': { label: 'Overhead claps', hint: 'Watch the space between two palms close and reopen above the head.', sample: clap },
  follow: { label: 'Follow the leader', hint: 'Follow the walking gold mark, move it yourself, or give everyone the same arm direction.', sample: follow },
  'dance-gather': { label: 'Dance: gather and expand', hint: 'In the raised view, watch gaps open between dance pockets, then close as people step back out.', sample: dance },
  'look-gather': { label: 'Disturbance: gather to look', hint: 'Place a point of interest, like a dropped prop. Nearby heads turn first, then some people step closer and stay to watch.', sample: observe },
};

function guideFor(name, options) {
  if (name !== 'follow' && name !== 'look-gather') return null;
  const { target, direction } = options;
  if (direction !== undefined) {
    if (name !== 'follow' || target !== undefined || !Number.isFinite(direction) || Math.abs(direction) > 1) {
      throw new RangeError('Follow accepts either a stage target or a direction from -1 to 1');
    }
    return { x: direction * 8, z: 2, parallel: 1 };
  }
  if (target !== undefined) {
    if (!Number.isFinite(target?.x) || !Number.isFinite(target?.z)) throw new TypeError('Target needs finite stage x and z');
    return { x: target.x, z: target.z, parallel: 0 };
  }
  return name === 'follow' ? null : { x: 0, z: middleZ, parallel: 0 };
}

function focusAt(cue, beat) {
  const to = cue.guide ?? { x: 9 * Math.sin(tau * Math.max(0, beat - cue.startBeat) / 8), z: 2.5, parallel: 0 };
  if (!cue.fromFocus || beat >= cue.changedAt + 0.75) return to;
  // Linear pickup also makes progress when a host sends a new target every frame.
  const t = Math.max(0, (beat - cue.changedAt) / 0.75), from = cue.fromFocus;
  return { x: mix(from.x, to.x, t), z: mix(from.z, to.z, t), parallel: mix(from.parallel, to.parallel, t) };
}

export function motionCue(previous, name, beat, options) {
  const guide = guideFor(name, options);
  if (previous?.kind === 'motion' && name === previous.name && previous.stopBeat === null) {
    if (previous.guide?.x === guide?.x && previous.guide?.z === guide?.z && previous.guide?.parallel === guide?.parallel) return previous;
    return { ...previous, guide, fromFocus: focusAt(previous, beat), changedAt: beat };
  }
  return { kind: 'motion', name, startBeat: Math.ceil(beat), stopBeat: null, guide, fromFocus: null };
}

export function motionAt(cue, beat) {
  const fade = cue.stopBeat === null ? 1 : 1 - ease(beat - cue.stopBeat);
  if (cue.stopBeat !== null) beat = Math.min(beat, cue.stopBeat);
  const age = beat - cue.startBeat;
  if (age < 0 || fade <= 0) return null;
  const focus = cue.name === 'follow' || cue.name === 'look-gather' ? focusAt(cue, beat) : null;
  return { kind: 'motion', cue, beat, age, fade, focus };
}

export function motionIntent(person, frame, phase = 0) {
  const a = standing(), age = frame.age - lag(person), name = frame.cue.name;
  if (age > 0 && (!person.watcher || name === 'follow' || name === 'look-gather')) {
    motions[name].sample(person, age + phase, a, frame);
  }
  if (frame.fade < 1) a.heading = Math.atan2(Math.sin(a.heading), Math.cos(a.heading));
  return { intent: a, weight: ease(age / 0.55) * frame.fade };
}

export function motionRig(person, frame) {
  const { intent, weight } = motionIntent(person, frame);
  return articulate(person, intent, weight);
}
