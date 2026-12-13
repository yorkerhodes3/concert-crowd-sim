// SPDX-License-Identifier: MIT
import { chantCue, groupAt, groupPose, waveCue } from './group-cues.js';
import { motions, motionAt, motionCue, motionRig } from './choreography.js';
import { anatomy } from './rig.js';

export function makeAudience(seed) {
  if (!Number.isSafeInteger(seed)) throw new TypeError('Crowd seed must be an integer');
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const people = [];
  for (const [row, count] of [51, 41, 31, 23].entries()) {
    let leaderDelay, wavePocket;
    for (let col = 0; col < count; col++) {
      const place = col % 4;
      if (place === 0) {
        leaderDelay = random() * 0.18;
        wavePocket = seed;
      }
      const x = (col + 0.5 + (random() - 0.5) * 0.55) / count;
      const person = {
        id: people.length,
        x, row, section: x < 1 / 3 ? 'left' : x < 2 / 3 ? 'center' : 'right',
        delay: leaderDelay + place * 0.23, watcher: place === 3,
        phase: random() * Math.PI * 2, build: 0.84 + random() * 0.32,
        look: Math.floor(random() * 4), shade: Math.floor(random() * 4),
        hand: random() < 0.5 ? -1 : 1,
        waveSeed: seed, wavePocket,
      };
      people.push(Object.assign(person, anatomy(person)));
    }
  }
  return people;
}

export const resting = Object.freeze({ listening: false, releaseBeat: null, engaged: false, group: null });

export function applyCue(state, action, beat, options = {}) {
  if (!Number.isFinite(beat)) throw new TypeError('Beat position must be finite');
  switch (action) {
    case 'call':
      return state.listening ? state : { ...resting, listening: true, engaged: true };
    case 'release':
      return state.listening ? { ...resting, releaseBeat: Math.ceil(beat), engaged: true } : state;
    case 'wave': {
      const group = waveCue(state.group, beat, options.beatsPerCrossing);
      return group === state.group ? state : { ...resting, engaged: true, group };
    }
    case 'chant':
      return { ...resting, engaged: true, group: chantCue(beat, options.from) };
    case 'settle':
      if (state.group?.kind === 'motion' && beat >= state.group.startBeat) {
        if (state.group.stopBeat !== null) return state;
        return { ...state, group: { ...state.group, stopBeat: beat } };
      }
      return { ...resting, engaged: state.engaged };
    default:
      if (Object.hasOwn(motions, action)) {
        const group = motionCue(state.group, action, beat, options);
        return group === state.group ? state : { ...resting, engaged: true, group };
      }
      throw new RangeError(`Unknown crowd cue: ${action}`);
  }
}

export function cueAt(group, beat) {
  return group?.kind === 'motion' ? motionAt(group, beat) : groupAt(group, beat);
}

export function pose(person, recipe, state, beat, group = cueAt(state.group, beat)) {
  const target = recipe.section === 'all' || recipe.section === person.section;
  const listening = target && state.listening;
  const elapsed = state.releaseBeat === null ? -1 : beat - state.releaseBeat - person.delay;
  const responds = target && !person.watcher && elapsed >= 0 && elapsed < recipe.beats;
  const intensity = responds ? Math.min(1, elapsed * 4, (recipe.beats - elapsed) * 1.7) : 0;
  const pulse = (1 - Math.cos(beat * 2 * Math.PI + person.phase * 0.12)) / 2;
  const sway = Math.sin(beat * Math.PI / 2 + person.phase) * (state.engaged ? 0.075 : 0);
  const body = {
    lean: sway * (listening ? 0.25 : 1) + (listening ? 0.10 * person.hand : 0),
    bob: state.engaged && !listening ? 0.055 * pulse : 0,
    jump: recipe.interaction === 'pump' && person.look === 1 ? intensity * 0.27 * pulse : 0,
    lift: recipe.interaction === 'pump' ? intensity * (0.50 + pulse * 0.50) : intensity,
    listening, quiet: recipe.interaction === 'quiet',
    gesture: null, facing: 0, mouth: 0, leftLift: 0, rightLift: 0,
    spatial: null,
  };
  if (group?.kind !== 'motion') return groupPose(body, person, group);
  body.spatial = motionRig(person, group);
  return body;
}
