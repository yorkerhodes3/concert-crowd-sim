// SPDX-License-Identifier: MIT
export const floorWidth = 24;
export const rowGap = 1.2;
export const middleZ = -1.5 * rowGap;
export const restingWrists = [[-0.14, -0.91, 0.10], [0.14, -0.91, 0.10]];

export function anatomy(person) {
  const bits = person.waveSeed;
  return {
    home: [(person.x - 0.5) * floorWidth, 0, -person.row * rowGap],
    upperArm: person.build * (0.285 + 0.075 * ((bits >>> 4) & 255) / 255),
    forearm: person.build * (0.255 + 0.065 * ((bits >>> 16) & 255) / 255),
    accent: ((bits >>> 12) & 255) / 255,
  };
}

export function standing() {
  return {
    dx: 0, dz: 0, lift: 0, dip: 0, heading: 0, lean: 0,
    wrists: [null, null], fists: [false, false],
  };
}

// Two rigid links reach for a wrist target; the elbow bends outward even at short reach.
function solveArm(shoulder, goal, side, upper, lower) {
  const [x, y, z] = goal, length = Math.hypot(x, y, z);
  const axis = length > 0 ? [x / length, y / length, z / length] : [0, -1, 0];
  const d = Math.max(Math.abs(upper - lower) + 1e-6, Math.min(upper + lower - 1e-6, length));
  const along = (upper * upper - lower * lower + d * d) / (2 * d);
  const bend = Math.sqrt(Math.max(0, upper * upper - along * along));
  const pole = [side, -0.5, -0.35];
  const dot = axis[0] * pole[0] + axis[1] * pole[1] + axis[2] * pole[2];
  let normal = pole.map((v, k) => v - dot * axis[k]);
  // If the target lies on the elbow pole, use a perpendicular in its X/Y plane.
  if (Math.hypot(...normal) < 1e-6) normal = [-axis[1], axis[0], 0];
  const norm = Math.hypot(...normal);
  return {
    elbow: shoulder.map((v, k) => v + along * axis[k] + bend * normal[k] / norm),
    hand: shoulder.map((v, k) => v + d * axis[k]),
  };
}

export function articulate(person, intent, blend) {
  const size = person.build, reach = person.upperArm + person.forearm;
  const dip = intent.dip * size * blend, lean = intent.lean * size * blend;
  const rig = {
    root: [person.home[0] + intent.dx * blend, intent.lift * size * blend, person.home[2] + intent.dz * blend],
    heading: intent.heading * blend, hip: [0, 0.91 * size - dip, 0],
    head: [lean, 1.61 * size - dip, 0.015 * size],
    shoulders: [], elbows: [], hands: [], fists: intent.fists,
  };
  for (const [i, side] of [-1, 1].entries()) {
    const shoulder = [side * 0.19 * size + lean, 1.38 * size - dip, 0];
    const rest = restingWrists[i], wrist = intent.wrists[i] ?? rest;
    const goal = rest.map((v, k) => (v + (wrist[k] - v) * blend) * reach);
    const arm = solveArm(shoulder, goal, side, person.upperArm, person.forearm);
    rig.shoulders.push(shoulder); rig.elbows.push(arm.elbow); rig.hands.push(arm.hand);
  }
  return rig;
}

/** Place a body-local joint in stage space: metres, +Y up, +Z toward the stage. */
export function stagePoint(rig, [x, y, z]) {
  const c = Math.cos(rig.heading), s = Math.sin(rig.heading);
  return [rig.root[0] + c * x + s * z, rig.root[1] + y, rig.root[2] - s * x + c * z];
}
