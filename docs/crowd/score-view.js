// SPDX-License-Identifier: MIT
import { makeAudience } from './model.js';
import { scoreRig } from './score.js';
import { coats, drawRig, hair, heads, place } from './spatial-view.js';

function stageTint(hex, haze) {
  const n = parseInt(hex.slice(1), 16);
  const rgb = [16, 8, 0].map((shift, i) => {
    const channel = (n >>> shift) & 255;
    return Math.round(channel + ([180, 139, 154][i] - channel) * haze);
  });
  return `rgb(${rgb.join(',')})`;
}

export function scoreView(canvas, seed) {
  const people = makeAudience(seed), ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is unavailable; the score cannot be drawn.');
  const wardrobe = people.map(p => {
    const haze = 0.045 * (3 - p.row);
    return [stageTint(coats[p.shade], haze), stageTint(heads[p.shade], haze), stageTint(hair[p.look], haze)];
  });
  return function draw(frame, override = 'script') {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(devicePixelRatio, 2), px = Math.round(w * dpr), py = Math.round(h * dpr);
    if (canvas.width !== px || canvas.height !== py) { canvas.width = px; canvas.height = py; }
    ctx.setTransform(px / w, 0, 0, py / h, 0, 0); ctx.clearRect(0, 0, w, h);
    const view = override === 'script' ? frame.chapter.view : override;
    const floor = view === 'floor', zoom = view === 'rail' ? 2.35 : 1;
    const center = view === 'rail' ? Math.max(0.5 / zoom, Math.min(1 - 0.5 / zoom, frame.chapter.center)) : 0.5;
    const width = w * zoom, camera = floor ? 'floor' : 'rear';
    const band = Math.min(h * 0.93, (width + h * 2) * 0.15);
    const cast = [];
    for (const p of people) {
      const rig = scoreRig(p, frame), site = place(rig.root, p, camera, width, h, band);
      site.x += w / 2 - center * width;
      if (site.x >= -site.unit && site.x <= w + site.unit) cast.push({ p, rig, site });
    }
    cast.sort((a, b) => a.site.depth - b.site.depth);
    for (const { p, rig, site } of cast) drawRig(ctx, p, rig, site, camera, ...wardrobe[p.id], 'rgba(255,215,169,.36)');
  };
}
