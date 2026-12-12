// SPDX-License-Identifier: MIT
export function waveCue(previous, beat, beatsPerCrossing = 4) {
  if (!Number.isFinite(beatsPerCrossing) || beatsPerCrossing < 2 || beatsPerCrossing > 16) {
    throw new RangeError('Wave pace must be 2 to 16 beats per crossing');
  }
  let startBeat = Math.ceil(beat);
  if (previous?.kind === 'wave') {
    if (previous.beatsPerCrossing === beatsPerCrossing) return previous;
    // Preserve the unfolded distance: both crest position and return direction survive a pace change.
    const distance = (beat - previous.startBeat) / previous.beatsPerCrossing;
    startBeat = distance > 0 ? beat - distance * beatsPerCrossing : previous.startBeat;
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
    const trip = (age / group.beatsPerCrossing) % 2;
    return { kind: 'wave', crest: 1 - Math.abs(1 - trip) };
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

export function groupPose(body, person, group) {
  if (!group) return body;
  if (group.kind === 'wave') {
    const distance = Math.abs(person.x - group.crest);
    if (distance < 0.14 && !person.watcher) {
      const rise = (1 + Math.cos(Math.PI * distance / 0.14)) / 2;
      body.gesture = 'wave';
      body.lift = rise;
      body.jump = 0.5 * rise;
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
