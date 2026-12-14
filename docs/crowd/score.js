// SPDX-License-Identifier: MIT
import { motionAt, motionCue, motionIntent, motions } from './choreography.js';
import { chantCue, groupAt, groupPose, passRoll, waveCue } from './group-cues.js';
import { getPreset } from './presets.js';
import { articulate, restingWrists, standing } from './rig.js';

const sections = ['all', 'left', 'center', 'right'];
export const views = ['rail', 'wide', 'floor'];
export const scoreActions = ['groove', 'call', 'release', 'settle', 'quiet', 'wave', 'chant', ...Object.keys(motions)];
const bodyChannels = {
  groove: ['dip', 'lean'], call: ['lean', 'heading'], release: ['lift', 'lean'], quiet: ['lean'],
  wave: ['lift'], chant: ['dip', 'lean', 'heading'], 'hands-sway': ['lean'], 'fist-pump': ['dip'],
  jump: ['lift', 'dip'], spin: ['dx', 'dz', 'heading'], 'overhead-clap': [], follow: ['heading'],
  'dance-gather': ['dx', 'dz', 'dip', 'heading'], 'look-gather': ['dx', 'dz', 'heading'],
};
const tau = Math.PI * 2;
const ease = x => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };

function requireValue(test, message) { if (!test) throw new RangeError(message); }
function number(value, where, min = -Infinity, max = Infinity) {
  requireValue(Number.isFinite(value) && value >= min && value <= max, `Invalid ${where}: ${value}`);
  return value;
}
function text(value, where) {
  requireValue(typeof value === 'string' && value.trim().length > 0, `Missing ${where}`);
  return value;
}
function object(value, where, keys) {
  requireValue(value && typeof value === 'object' && !Array.isArray(value), `Expected an object at ${where}`);
  for (const key of Object.keys(value)) requireValue(keys.includes(key), `Unknown ${where} field: ${key}`);
}
function items(value, where, min, max) {
  requireValue(Array.isArray(value) && value.length >= min && value.length <= max, `${where} needs ${min}–${max} entries`);
  return value;
}
function ordered(at, previous, duration, where) {
  number(at, where, 0, duration);
  requireValue(at < duration && (previous ? at > previous.at : at === 0), `${where} must start at zero and increase`);
}
function atTime(list, time) {
  let lo = 0, hi = list.length;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (list[mid].at <= time) lo = mid; else hi = mid;
  }
  return list[lo];
}
const segmentBeat = (segment, time) => segment.beat + (time - segment.at) * (segment.bpm ?? 0) / 60;

/** JSON is data only. Times/fades are seconds in the reference edit; beats are derived once from its tempo map. */
export function compileScore(raw) {
  object(raw, 'score', ['version', 'title', 'duration', 'seed', 'reference', 'tempo', 'chapters', 'cues', 'notes']);
  requireValue(raw.version === 1, 'Expected score version 1');
  const duration = number(raw.duration, 'duration', 0);
  requireValue(duration > 0, 'Duration must be positive');
  text(raw.title, 'score title');
  requireValue(Number.isSafeInteger(raw.seed), 'Seed must be an integer');
  if (raw.reference !== undefined) text(raw.reference, 'reference');
  const tempo = [];
  for (const s of items(raw.tempo, 'tempo', 1, 128)) {
    object(s, 'tempo', ['at', 'bpm', 'beat']);
    const prev = tempo.at(-1);
    ordered(s.at, prev, duration, 'tempo position');
    if (s.bpm !== null) requireValue(number(s.bpm, 'BPM', 0, 600) > 0, 'BPM must be positive or null (unmetered)');
    const beat = s.beat === undefined ? (prev ? segmentBeat(prev, s.at) : 0) : number(s.beat, 'beat anchor');
    tempo.push({ at: s.at, bpm: s.bpm, beat });
  }
  const beatAt = t => segmentBeat(atTime(tempo, t), t);
  const chapters = [];
  for (const m of items(raw.chapters, 'chapters', 1, 128)) {
    object(m, 'chapter', ['at', 'title', 'observe', 'compare', 'limit', 'view', 'center']);
    ordered(m.at, chapters.at(-1), duration, 'chapter position');
    text(m.title, 'chapter title');
    for (const field of ['observe', 'compare', 'limit']) if (m[field] !== undefined) text(m[field], field);
    const view = m.view ?? 'wide';
    requireValue(views.includes(view), `Unknown chapter view: ${view}`);
    chapters.push({ ...m, view, center: number(m.center ?? 0.5, 'frame center', 0, 1), index: chapters.length });
  }
  const calls = new Map(), cues = [];
  for (const c of items(raw.cues, 'cues', 0, 512)) {
    const id = cues.length, where = `cue ${id + 1}`;
    object(c, where, ['start', 'end', 'action', 'section', 'row', 'fadeIn', 'fadeOut', 'strength', 'share', 'rate', 'phase', 'options']);
    const start = number(c.start, `${where} start`, 0, duration), end = number(c.end, `${where} end`, start, duration);
    requireValue(end > start && (!id || start >= cues[id - 1].start), `${where}: use a positive interval in start order`);
    const action = c.action, section = c.section ?? 'all';
    requireValue(scoreActions.includes(action), `${where}: unknown action ${action}`);
    requireValue(sections.includes(section), `${where}: unknown section ${section}`);
    if (c.row !== undefined) requireValue(Number.isInteger(c.row) && c.row >= 0 && c.row <= 3, `${where}: row must be 0–3`);
    const defaultFade = Math.min(0.8, (end - start) / 3);
    const fadeIn = number(c.fadeIn ?? defaultFade, `${where} fadeIn`, 0);
    const fadeOut = number(c.fadeOut ?? defaultFade, `${where} fadeOut`, 0);
    requireValue(fadeIn > 0 && fadeOut > 0 && fadeIn + fadeOut <= end - start + 1e-8, `${where}: positive fades must fit inside the cue`);
    const rate = number(c.rate ?? 1, `${where} rate`, 0.125, 8), startBeat = beatAt(start) * rate;
    const phase = number(c.phase ?? 0, `${where} gesture phase`, 0, 1);
    if (phase) requireValue(['hands-sway', 'jump', 'fist-pump', 'overhead-clap', 'groove', 'dance-gather'].includes(action),
      `${where}: phase applies to rhythmic gestures, not ${action}`);
    const strength = number(c.strength ?? 1, `${where} strength`, 0, 1), share = number(c.share ?? 1, `${where} share`, 0, 1);
    const options = c.options === undefined ? {} : c.options;
    const fields = { wave: ['beatsPerCrossing'], chant: ['from'], follow: ['target', 'direction'], 'look-gather': ['target'], release: ['preset'], quiet: ['hands'] };
    object(options, `${where} options`, fields[action] ?? []);
    if (action === 'quiet' && options.hands !== undefined) requireValue(['face', 'chest'].includes(options.hands), `${where}: quiet hands must be face or chest`);
    let group = null, recipe = null;
    if (action === 'call') calls.set(section, start);
    if (action === 'settle') {
      requireValue(section === 'all' && c.row === undefined && share === 1 && strength === 1,
        `${where}: settle clears the whole room; use fadeOut to end an individual item`);
      calls.clear();
      for (const prior of cues) if (prior.end > start && prior.stop === undefined) prior.stop = { start, fade: fadeIn };
    }
    if (action === 'release') {
      requireValue(calls.has(section) && calls.get(section) < start, `${where}: release needs an earlier, unconsumed call to ${section}`);
      calls.delete(section);
      recipe = getPreset(options.preset ?? 'your-turn');
    }
    if (Object.hasOwn(motions, action)) group = motionCue(null, action, startBeat, options);
    if (action === 'wave') group = waveCue(null, startBeat, options.beatsPerCrossing);
    if (action === 'chant') group = chantCue(startBeat, options.from);
    cues.push({ id, start, end, action, section, row: c.row, strength, share, rate, phase, fadeIn, fadeOut,
      group, recipe, startBeat, hands: options.hands });
  }
  const notes = items(raw.notes === undefined ? [] : raw.notes, 'notes', 0, 512).map((n, i) => {
    const where = `note ${i + 1}`;
    object(n, where, ['at', 'text', 'rating']);
    number(n.at, `${where} position`, 0, duration);
    requireValue(text(n.text, `${where} text`).length <= 400, `${where}: use at most 400 characters`);
    if (n.rating !== undefined) text(n.rating, `${where} rating`);
    return { ...n };
  });
  return { title: raw.title, seed: raw.seed, duration, tempo, chapters, cues, notes };
}

function envelope(cue, t, offset = 0) {
  const settle = cue.stop ? ease((cue.stop.start + cue.stop.fade - t) / cue.stop.fade) : 1;
  return ease((t - cue.start - offset) / (cue.fadeIn - offset)) * ease((cue.end - t - offset) / (cue.fadeOut - offset)) * cue.strength * settle;
}

export function sampleLayer(cue, beat, weight) {
  const b = beat * cue.rate, group = cue.group;
  return { cue, beat: b, weight, frame: group?.kind === 'motion' ? motionAt(group, b) : groupAt(group, b) };
}

export function scoreFrame(score, seconds) {
  const time = Math.max(0, Math.min(score.duration, number(seconds, 'play position')));
  const segment = atTime(score.tempo, time), beat = segmentBeat(segment, time), layers = [];
  for (const cue of score.cues) {
    if (cue.start > time) break;
    if (time >= cue.end || (cue.stop && time >= cue.stop.start + cue.stop.fade)) continue;
    layers.push(sampleLayer(cue, beat, envelope(cue, time)));
  }
  return { time, beat, bpm: segment.bpm, chapter: atTime(score.chapters, time), layers,
    breath: tau * (time / score.duration) * Math.max(1, Math.round(score.duration / 4)) };
}

function cueIntent(p, layer) {
  const { cue, frame, beat } = layer;
  if (cue.action === 'settle') return null;
  if (cue.group?.kind === 'motion') return frame ? motionIntent(p, frame, cue.phase) : null;
  const a = standing(), side = p.hand > 0 ? 1 : 0;
  const age = beat - Math.ceil(cue.startBeat) - p.delay;
  const pulse = (1 - Math.cos(tau * (beat + cue.phase - p.delay))) / 2;
  if (cue.group) {
    if (!frame) return null;
    const b = groupPose({ gesture: null, lean: 0, bob: 0, jump: 0, lift: 0, leftLift: 0, rightLift: 0, mouth: 0 }, p, frame);
    a.lean = b.lean; a.lift = b.jump * 0.65; a.dip = b.bob * 0.5;
    if (frame.kind === 'wave') {
      for (const [i, lift] of [b.leftLift, b.rightLift].entries()) {
        a.wrists[i] = [(i ? 1 : -1) * (0.14 + 0.29 * lift), -0.91 + 1.84 * lift, 0.1];
      }
    } else if (b.facing) {
      a.heading = b.facing * 1.12;
      const chantAge = beat - cue.group.startBeat, phrase = chantAge % 4;
      const handoff = ease(phrase / 0.55) * ease((4 - phrase) / 0.55);
      a.lean *= handoff; a.dip *= handoff;
      if (b.gesture === 'chant') {
        const i = b.facing > 0 ? 1 : 0, target = [b.facing * 0.08, 0.4, 0.27];
        a.wrists[i] = restingWrists[i].map((v, j) => v + (target[j] - v) * handoff);
      }
      return { intent: a, weight: ease(chantAge / 0.65) * ease((8 - chantAge) / 0.75) };
    }
  } else if (cue.action === 'call') {
    a.heading = 0.15 * p.hand; a.lean = 0.055 * p.hand;
    if (p.accent > 0.78) a.wrists[side] = [p.hand * 0.08, 0.27, 0.20];
  } else if (cue.action === 'quiet' || (cue.action === 'release' && cue.recipe.interaction === 'quiet')) {
    if (cue.action === 'release' && age < 0) return null;
    if (cue.hands === 'face') {
      for (const [i, sign] of [-1, 1].entries()) a.wrists[i] = [-sign * 0.21, 0.30 + 0.03 * p.accent, 0.31];
    } else if (p.accent > 0.26) a.wrists[side] = [-p.hand * 0.22, -0.13, 0.34];
    a.lean = 0.045 * p.hand;
    if (cue.action === 'release') return { intent: a, weight: ease(age / 0.6) };
  } else if (cue.action === 'release') {
    if (age <= 0 || p.watcher) return null;
    const lift = cue.recipe.interaction === 'pump' ? 0.46 + 0.44 * pulse : 0.86;
    a.wrists[side] = [p.hand * 0.32, lift, 0.22]; a.lift = 0.07 * pulse;
    return { intent: a, weight: ease(age / 0.6) };
  } else {
    a.dip = (p.watcher ? 0.012 : 0.065) * pulse;
    a.lean = 0.065 * Math.sin(Math.PI * beat / 2 + p.phase);
  }
  return { intent: a, weight: 1 };
}

/** Mix targets, not rendered images or solved elbows. Bones stay the same length across a handoff. */
export function scoreRig(p, frame) {
  const a = standing(), grip = [0, 0], armWeights = [0, 0];
  const weights = { dx: 0, dz: 0, lift: 0, dip: 0, lean: 0, heading: 0 };
  a.wrists = [[0, 0, 0], [0, 0, 0]];
  let sin = 0, cos = 0;
  for (const layer of frame.layers) {
    const c = layer.cue;
    if ((c.section !== 'all' && c.section !== p.section) || (c.row !== undefined && c.row !== p.row) ||
        passRoll(p.waveSeed, c.id) / 0x100000000 >= c.share) continue;
    const lag = Math.min(c.fadeIn, c.fadeOut, 0.42) * (0.06 + 0.45 * p.delay);
    // A latched pad has a receiver-timed gate, not a start/end in the authored edit.
    const weight = layer.lane === undefined ? envelope(c, frame.time, lag) : layer.weight;
    if (weight <= 0) continue;
    const sample = cueIntent(p, layer);
    if (!sample) continue;
    const b = sample.intent, w = weight * sample.weight;
    for (const k of bodyChannels[c.action]) {
      weights[k] += w;
      if (k === 'heading') { sin += Math.sin(b.heading) * w; cos += Math.cos(b.heading) * w; }
      else a[k] += b[k] * w;
    }
    for (let i = 0; i < 2; i++) {
      const target = b.wrists[i];
      if (!target) continue; // An idle wrist on a groove layer must not pull down someone else's overhead clap.
      armWeights[i] += w;
      for (let j = 0; j < 3; j++) a.wrists[i][j] += (target[j] - restingWrists[i][j]) * w;
      if (b.fists[i]) grip[i] += w;
    }
  }
  for (const k of ['dx', 'dz', 'lift', 'dip', 'lean']) a[k] /= Math.max(1, weights[k]);
  a.lean += 0.023 * Math.sin(frame.breath + p.phase) * Math.max(0, 1 - weights.lean);
  a.heading = Math.atan2(sin, cos + Math.max(0, 1 - weights.heading));
  for (let i = 0; i < 2; i++) {
    const divisor = Math.max(1, armWeights[i]);
    for (let j = 0; j < 3; j++) a.wrists[i][j] = restingWrists[i][j] + a.wrists[i][j] / divisor;
    grip[i] /= divisor;
  }
  return { ...articulate(p, a, 1), grip };
}

/** A deliberately uncalibrated vocabulary check for any finite edit; never claims to recognize a video. */
export function starterScore(duration = 48, title = 'Control reel', reference) {
  const times = v => (v / 48) * duration, at = (v, title, compare) => ({ at: times(v), title, compare });
  const clip = (s, e, action, extra = {}) => ({ start: times(s), end: times(e), action,
    fadeIn: times(Math.min(0.8, (e - s) / 3)), fadeOut: times(Math.min(1.2, (e - s) / 3)), ...extra });
  return { version: 1, title, duration, seed: 41, ...(reference ? { reference } : {}),
    tempo: [{ at: 0, bpm: 96 }, { at: times(16), bpm: 120 }],
    chapters: [at(0, 'Invite & answer', 'Wait through the call; check the first answering hands.'),
      at(10, 'Percussion', 'Look for a dip before a jump and a bent pumping elbow.'),
      at(20, 'Across the room', 'Check the moving crest and opposing sections.'),
      at(32, 'Floor phrases', 'Watch feet return home; inspect local attention, not just arms.')],
    cues: [clip(0,48,'groove',{ strength: 0.16 }), clip(0,4,'call',{ section:'left' }),
      clip(3.8,8,'release',{ section:'left' }), clip(5.5,12,'hands-sway'), clip(9,15,'fist-pump'),
      clip(12,18,'jump',{ share:0.6 }), clip(15,21,'overhead-clap'), clip(18,25,'wave',{ options:{beatsPerCrossing:3} }),
      clip(22,28,'chant',{ options:{from:'right'} }), clip(26,33,'follow',{ options:{direction:-1} }),
      clip(30,37,'dance-gather'), clip(34,39,'spin',{ share:0.20 }), clip(37,44,'look-gather',{ options:{target:{x:3,z:-1.6}} }),
      clip(42,48,'quiet'), clip(46,48,'settle')] };
}
