// SPDX-License-Identifier: MIT
import { floorWidth, middleZ, rowGap } from './rig.js';

const angle = 0.36, ca = Math.cos(angle), sa = Math.sin(angle);
const spanX = floorWidth * ca + 3 * rowGap * sa, spanZ = floorWidth * sa + 3 * rowGap * ca;
export const coats = ['#232031', '#313044', '#352630', '#192532'];
export const heads = ['#ab795f', '#785044', '#b98965', '#624039'];
export const hair = ['#34242c', '#51342d', '#91644b', '#1d1b28'];

export function place(root, person, camera, w, h, band) {
  const [x, y, z] = root;
  if (camera === 'floor') {
    const depth = 0.5 - (x * sa + (z - middleZ) * ca) / spanZ;
    const unit = Math.min(0.19 * h, 0.025 * w) * (0.8 + 0.45 * depth);
    const ground = h * (0.40 + 0.56 * depth) - 0.84 * y * unit * 1.12;
    return { x: w * (0.5 + 0.94 * (x * ca - (z - middleZ) * sa) / spanX), ground,
      base: ground - 0.84 * unit * 1.12 * 0.98 * person.build, unit, depth };
  }
  const depth = -z / (3 * rowGap), unit = band * (0.22 + 0.25 * depth);
  const base = h + band * (-0.33 + 0.47 * depth + Math.sin(person.phase) * 0.04) - y * unit * 1.12;
  return { x: w * (0.5 + x / floorWidth), ground: base + unit * 1.12 * 0.98 * person.build, base, unit, depth };
}

export function ellipse(ctx, x, y, rx, ry, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI); ctx.fill();
}

function link(ctx, a, b, width, color) {
  ctx.strokeStyle = color; ctx.lineWidth = width;
  ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
}

export function drawRig(ctx, p, rig, site, camera, coat, skin, hair, rim) {
  const floor = camera === 'floor', yaw = rig.heading - (floor ? angle : 0);
  const c = Math.cos(yaw), s = Math.sin(yaw), size = p.build;
  const project = ([x, y, z]) => {
    const depth = -s * x + c * z;
    return [c * x + s * z, -y * (floor ? 0.84 : 1) - depth * (floor ? 0.54 : 0.07), depth];
  };
  ctx.save(); ctx.translate(site.x, site.ground); ctx.scale(site.unit * 1.12, site.unit * 1.12);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const shoulders = rig.shoulders.map(project), elbows = rig.elbows.map(project), hands = rig.hands.map(project);
  function drawArm(i) {
    link(ctx, shoulders[i], elbows[i], 0.125 * size, coat);
    link(ctx, elbows[i], hands[i], 0.086 * size, skin);
    const [x, y] = hands[i];
    if (rig.grip) {
      const g = rig.grip[i], rx = size * (0.055 + 0.020 * g), ry = size * (0.083 - 0.017 * g);
      ctx.fillStyle = skin; ctx.beginPath();
      ctx.roundRect(x - rx, y - ry, 2 * rx, 2 * ry, rx * (1 - 0.55 * g)); ctx.fill();
    } else if (rig.fists[i]) {
      ctx.fillStyle = skin; ctx.beginPath();
      ctx.roundRect(x - 0.075 * size, y - 0.066 * size, 0.15 * size, 0.132 * size, 0.035 * size); ctx.fill();
    } else ellipse(ctx, x, y, 0.055 * size, 0.083 * size, skin);
  }
  for (const [i, side] of [-1, 1].entries()) {
    if (hands[i][2] >= 0) drawArm(i);
    const hip = project([side * 0.12 * size, rig.hip[1], 0]);
    const knee = project([side * 0.14 * size, rig.hip[1] * 0.50, 0.08 * size + (0.91 * size - rig.hip[1]) * 0.8]);
    const foot = project([side * 0.155 * size, 0, 0.05 * size]);
    link(ctx, hip, knee, 0.15 * size, coat);
    link(ctx, knee, foot, 0.12 * size, coat);
  }
  const [hx, hy] = project(rig.head), hip = project(rig.hip);
  const top = (shoulders[0][1] + shoulders[1][1]) / 2, mid = (shoulders[0][0] + shoulders[1][0]) / 2;
  const half = size * (0.15 + 0.13 * Math.abs(c));
  ctx.fillStyle = coat; ctx.beginPath(); ctx.moveTo(mid - half, top + 0.07 * size);
  ctx.quadraticCurveTo(mid, top - 0.12 * size, mid + half, top + 0.07 * size);
  ctx.lineTo(hip[0] + half * 0.92, hip[1] + 0.08 * size);
  ctx.lineTo(hip[0] - half * 0.92, hip[1] + 0.08 * size); ctx.fill();
  ellipse(ctx, hx, hy, 0.16 * size, 0.20 * size, skin);
  if (c < -0.25) {
    ellipse(ctx, hx, hy - 0.13 * size, 0.16 * size, 0.095 * size, hair);
    for (const eye of [-1, 1]) ellipse(ctx, hx + (0.055 * eye + 0.046 * s) * size,
      hy - 0.025 * size, 0.017 * size, 0.014 * size, '#302431');
  } else {
    ellipse(ctx, hx - 0.043 * s * size, hy - 0.027 * size, (0.125 + 0.035 * Math.max(0, c)) * size, 0.19 * size, hair);
    if (Math.abs(s) > 0.42) ellipse(ctx, hx + s * 0.15 * size, hy + 0.012 * size, 0.044 * size, 0.035 * size, skin);
    if (p.look === 0) ellipse(ctx, hx + (0.09 * c - 0.10 * s) * size, hy + 0.10 * size, 0.11 * size, 0.23 * size, hair);
  }
  if (p.look === 2) ellipse(ctx, hx - (0.10 * c + 0.115 * s) * size, hy - 0.135 * size, 0.085 * size, 0.09 * size, hair);
  if (rim) {
    ctx.strokeStyle = rim; ctx.lineWidth = 0.014 * size;
    ctx.beginPath(); ctx.ellipse(hx, hy - 0.02 * size, 0.152 * size, 0.193 * size, 0, 3.58, 4.81); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(mid - half, top + 0.07 * size);
    ctx.quadraticCurveTo(mid - half * 0.74, top + 0.018 * size, mid - half * 0.43, top - 0.003 * size); ctx.stroke();
  }
  for (let i = 0; i < 2; i++) if (hands[i][2] < 0) drawArm(i);
  ctx.restore();
}

export function drawFocus(ctx, frame, camera, w, h, band) {
  if (!frame.focus) return;
  const { x, z, parallel } = frame.focus;
  const site = place([x, 0, z], { build: 1, phase: 0 }, camera, w, h, band);
  const px = Math.max(9, Math.min(w - 9, site.x));
  const py = camera === 'floor' && frame.cue.name === 'look-gather' ? site.ground : 9;
  ctx.save(); ctx.globalAlpha = frame.fade; ctx.strokeStyle = '#ffdc96'; ctx.fillStyle = '#322b39'; ctx.lineWidth = 2;
  ctx.translate(px, py);
  if (parallel > 0.5) ctx.rotate(Math.atan2(x, 2));
  ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(5, 3); ctx.lineTo(0, parallel > 0.5 ? 0 : 6);
  ctx.lineTo(-5, 3); ctx.closePath();
  ctx.fill(); ctx.stroke(); ctx.restore();
}
