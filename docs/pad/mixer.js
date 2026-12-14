// SPDX-License-Identifier: MIT
import { sampleLayer } from '../crowd/score.js';

const ease = n => { const t = Math.max(0, Math.min(1, n)); return t * t * (3 - 2 * t); };
const baseKeys = ['wire', 'type', 'run', 'epoch', 'seq', 'pack'];
export function exactKeys(value, keys) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && keys.every(k => Object.hasOwn(value, k));
}

export function createMixer(bank) {
  const run = crypto.randomUUID(), lanes = new Map();
  let epoch = 0, seq = 0;
  function reset() { lanes.clear(); epoch++; seq = 0; }
  function advance(clock) {
    for (const [i, l] of lanes) {
      if (l.started === null && clock.bpm !== null && clock.beat >= l.anchor) {
        l.started = Math.max(l.requested, clock.time - (clock.beat - l.anchor) * 60 / clock.bpm);
      }
      if (l.release && clock.time >= l.release.end) lanes.delete(i);
    }
  }
  function level(l, cue, time) {
    if (l.started === null) return 0;
    return l.release ? l.release.from * ease((l.release.end - time) / (l.release.end - l.release.at)) :
      l.gain * cue.strength * ease((time - l.started) / cue.fadeIn);
  }
  function apply(m, clock) {
    const stop = m?.type === 'pads.stop';
    if (!exactKeys(m, stop ? baseKeys : [...baseKeys, 'lane', 'clip', 'mode', 'gain', 'grid']) ||
        m.wire !== 1 || (!stop && m.type !== 'lane.set')) throw new RangeError('Invalid pad command.');
    if (m.run !== run || m.epoch !== epoch || m.pack !== bank.digest) throw new RangeError('Take or pad pack changed; use the current snapshot.');
    if (!Number.isSafeInteger(m.seq) || m.seq <= seq) throw new RangeError('Stale pad sequence.');
    if (!stop && (!Number.isInteger(m.lane) || !bank.pads[m.lane] || bank.pads[m.lane].id !== m.clip ||
        !['loop','off'].includes(m.mode) || !['now','nextBeat'].includes(m.grid) ||
        !Number.isFinite(m.gain) || m.gain < 0 || m.gain > 1)) throw new RangeError('Unknown pad or invalid pad settings.');
    let l = lanes.get(m.lane);
    if (!stop && m.mode === 'loop' && (!l || l.release) && clock.bpm === null &&
        !(m.grid === 'now' && bank.pads[m.lane].cue.action === 'quiet')) throw new RangeError('Unmetered: use Quiet rail on Now or wait for a metered passage.');
    advance(clock); l = lanes.get(m.lane);
    if (stop) lanes.clear();
    else if (m.mode === 'off') {
      if (l && !l.release) {
        if (l.started === null || !clock.playing) lanes.delete(m.lane);
        else {
          const cue = bank.pads[m.lane].cue;
          l.release = { at: clock.time, end: clock.time + cue.fadeOut, from: level(l, cue, clock.time) };
        }
      }
    } else if (l && !l.release) l.gain = m.gain;
    else {
      const anchor = m.grid === 'now' ? clock.beat : Math.ceil(clock.beat);
      lanes.set(m.lane, { anchor, requested: clock.time, started: anchor === clock.beat ? clock.time : null, gain: m.gain, release: null });
    }
    seq = m.seq;
  }
  function snapshot(clock) {
    advance(clock);
    const { time, beat, bpm, playing, seed } = clock;
    return { wire: 1, type: 'state', run, epoch, seq, pack: bank.digest, seed, clock: { time, beat, bpm, playing },
      lanes: [...lanes].map(([lane, l]) => ({ lane, clip: bank.pads[lane].id, anchor: l.anchor, gain: l.gain,
        status: l.release ? 'releasing' : l.started === null ? 'queued' : 'playing' })) };
  }
  function mix(frame) {
    if (!lanes.size) return frame;
    advance(frame);
    const layers = [...frame.layers];
    for (const [lane, l] of lanes) {
      if (l.started === null) continue;
      const cue = bank.pads[lane].cue, age = Math.max(0, frame.beat - l.anchor);
      // The chant is a finite eight-beat exchange. The wave keeps its pass counter across returns.
      const beat = cue.action === 'chant' ? age % (8 / cue.rate) : age;
      layers.push({ ...sampleLayer(cue, beat, level(l, cue, frame.time)), lane });
    }
    return { ...frame, layers };
  }
  return { apply, snapshot, mix, reset };
}
