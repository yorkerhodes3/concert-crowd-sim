// SPDX-License-Identifier: MIT
// Times in outbound crossings, so retiming one cue also retimes its current gestures.
const RETURN_TRAVEL = 1.5;
const TURNAROUND = 0.14;
const RETURN_START = 1 + TURNAROUND;
const ROUND_TRIP = RETURN_START + RETURN_TRAVEL + TURNAROUND;

export function waveCue(previous, beat, beatsPerCrossing = 4) {
  if (!Number.isFinite(beatsPerCrossing) || beatsPerCrossing < 2 || beatsPerCrossing > 16) {
    throw new RangeError('Wave pace must be 2 to 16 beats per crossing');
  }
  let startBeat = Math.ceil(beat);
  if (previous?.kind === 'wave') {
    if (previous.beatsPerCrossing === beatsPerCrossing) return previous;
    const elapsed = (beat - previous.startBeat) / previous.beatsPerCrossing;
    startBeat = elapsed > 0 ? beat - elapsed * beatsPerCrossing : previous.startBeat;
  }
  return { kind: 'wave', startBeat, beatsPerCrossing };
}

export function chantCue(beat, from = 'left') {
  if (from !== 'left' && from !== 'right') throw new RangeError('Chant lead must be left or right');
  return { kind: 'chant', startBeat: Math.ceil(beat), from };
}

export function groupAt(group, beat) {
  if (!group || beat < group.startBeat) return null;
  const age = beat - group.startBeat;
  if (group.kind === 'wave') {
    const elapsed = age / group.beatsPerCrossing, cycle = Math.floor(elapsed / ROUND_TRIP);
    const local = elapsed - cycle * ROUND_TRIP, returning = local >= RETURN_START;
    const time = returning ? local - RETURN_START : local;
    const crest = returning ? Math.max(0, 1 - time / RETURN_TRAVEL) : Math.min(1, time);
    return { kind: 'wave', crest, pass: cycle * 2 + Number(returning), time };
  }
  if (age >= 8) return null;
  const first = age < 4, opposite = group.from === 'left' ? 'right' : 'left';
  const sender = first ? group.from : opposite;
  const phrase = age % 4;
  // Two short syllables, a longer one, then room for the other section to answer.
  const mouth = phrase < 2 ? Math.sin(Math.PI * Math.min(1, (phrase % 1) / 0.72)) :
    Math.sin(Math.PI * Math.min(1, (phrase - 2) / 1.4));
  return { kind: 'chant', sender, mouth, words: first ? 'Hey! Hey!' : 'Ho! Ho!' };
}

// Stateless per-pass draws: seeking, dropping a frame or resizing never rerolls the crowd.
export function passRoll(seed, pass) {
  let bits = seed ^ Math.imul(pass + 1, 0x9e3779b9);
  bits = Math.imul(bits ^ (bits >>> 16), 0x21f0aaad);
  bits = Math.imul(bits ^ (bits >>> 15), 0x735a2d97);
  return (bits ^ (bits >>> 15)) >>> 0;
}

function armRise(age, duration) {
  if (age <= 0 || age >= duration) return 0;
  const t = age / duration;
  return (1 - Math.cos(Math.PI * (t < 0.4 ? t / 0.4 : (1 - t) / 0.6))) / 2;
}

function addWavePass(body, person, pass, time) {
  const returning = pass % 2 === 1;
  const travel = returning ? 1 - person.x : person.x;
  const sinceArrival = time - travel * (returning ? RETURN_TRAVEL : 1);
  if (sinceArrival <= 0 || sinceArrival >= 1) return;

  const roll = passRoll(person.waveSeed, pass);
  const nearTurn = pass === 0 ? 0 : Math.max(0, 1 - 4 * travel);
  const participation = returning ? 0.76 - 0.22 * nearTurn : 0.93 - 0.12 * nearTurn;
  if ((roll & 255) / 256 >= participation) return;

  const pocket = (passRoll(person.wavePocket, pass) & 255) / 255;
  const notice = ((roll >>> 8) & 255) / 255;
  const lag = pocket * (returning ? 0.13 : 0.035) + notice * ((returning ? 0.13 : 0.06) + nearTurn * 0.12);
  const age = sinceArrival - lag;
  const height = 0.58 + 0.53 * (((roll >>> 16) & 255) / 255);
  const style = roll >>> 24;
  const duration = 0.23 + 0.12 * ((style >>> 2) / 63) + (returning ? 0.05 : 0);
  const primary = height * armRise(age, duration);
  const secondary = style & 2 ? height * (0.62 + 0.34 * pocket) * armRise(age - 0.025 - 0.04 * notice, duration) : 0;
  if (primary + secondary === 0) return;
  const hand = style & 1 ? person.hand : -person.hand;
  body.gesture = 'wave';
  body.leftLift = Math.max(body.leftLift, hand < 0 ? primary : secondary);
  body.rightLift = Math.max(body.rightLift, hand > 0 ? primary : secondary);
  body.lift = Math.max(body.leftLift, body.rightLift);
  body.jump = Math.max(body.jump, (0.22 + 0.35 * notice) * Math.max(primary, secondary));
}

export function groupPose(body, person, group) {
  if (!group) return body;
  if (group.kind === 'wave') {
    if (!person.watcher) {
      // At the rail a late hand can still be coming down while a neighbor starts the next pass.
      if (group.pass > 0 && group.time < 1) {
        const previousTravel = group.pass % 2 ? 1 : RETURN_TRAVEL;
        addWavePass(body, person, group.pass - 1, group.time + previousTravel + TURNAROUND);
      }
      addWavePass(body, person, group.pass, group.time);
    }
  } else if (person.section !== 'center') {
    body.facing = person.section === 'left' ? 1 : -1;
    if (person.section === group.sender && !person.watcher) {
      body.gesture = 'chant';
      body.mouth = group.mouth;
      body.lean += body.facing * (0.12 + 0.15 * group.mouth);
      body.bob += 0.14 * group.mouth;
    } else {
      body.listening = true;
      body.lean *= 0.3;
    }
  }
  return body;
}
