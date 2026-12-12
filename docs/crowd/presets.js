// SPDX-License-Identifier: MIT
export const presets = {
  'your-turn': {
    name: 'Your turn', bpm: 111, section: 'left', interaction: 'reach', beats: 4,
    description: 'Invite the left side. Hold as long as you like, then reveal to let them answer.',
  },
  'catch-the-beat': {
    name: 'Catch the beat', bpm: 120, section: 'all', interaction: 'pump', beats: 6,
    description: 'Invite the room, then release a short run of pumps and jumps. Some people stay on half-time.',
  },
  'the-entrance': {
    name: 'The entrance', bpm: 109, section: 'center', interaction: 'quiet', beats: 5,
    description: 'Hold the center section for an entrance. The reply is a lean and a hand to the chest, not a jump.',
  },
};

export function getPreset(id) {
  if (!Object.hasOwn(presets, id)) throw new RangeError(`Unknown crowd preset: ${id}`);
  return presets[id];
}
