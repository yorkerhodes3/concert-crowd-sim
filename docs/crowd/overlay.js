// SPDX-License-Identifier: MIT
import { getPreset } from './presets.js';
import { applyCue, makeAudience, pose, resting } from './model.js';

const coats = ['#232031', '#313044', '#352630', '#192532'];
const heads = ['#ab795f', '#785044', '#b98965', '#624039'];
const hair = ['#34242c', '#51342d', '#91644b', '#1d1b28'];

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function figure(ctx, person, p, w, h) {
  const depth = person.row / 3;
  const unit = Math.min(h * (0.34 + 0.20 * depth), w * (0.021 + 0.024 * depth)) * person.build;
  const base = h * (0.67 + 0.47 * depth + Math.sin(person.phase) * 0.04);
  ctx.save();
  ctx.translate(w * person.x, base - unit * (p.jump + p.bob));
  ctx.scale(unit, unit);
  ctx.rotate(p.lean);
  const shirt = coats[person.shade], skin = heads[person.shade], side = person.hand;
  if (p.lift > 0) {
    const elbow = [side * (0.39 + 0.12 * p.lift), -0.20 - 0.34 * p.lift];
    const end = p.quiet ? [side * (0.38 - 0.21 * p.lift), -0.15 - 0.43 * p.lift] :
      [side * (0.35 + 0.23 * p.lift), -0.15 - 1.28 * p.lift];
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 0.13; ctx.strokeStyle = shirt;
    ctx.beginPath(); ctx.moveTo(side * 0.20, -0.45); ctx.lineTo(...elbow); ctx.stroke();
    ctx.lineWidth = 0.095; ctx.strokeStyle = skin;
    ctx.beginPath(); ctx.moveTo(...elbow); ctx.lineTo(...end); ctx.stroke();
    ellipse(ctx, ...end, 0.083, 0.105, skin);
  }
  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.moveTo(-0.45, 0.45); ctx.quadraticCurveTo(-0.44, -0.44, -0.22, -0.49);
  ctx.quadraticCurveTo(0, -0.57, 0.22, -0.49);
  ctx.quadraticCurveTo(0.44, -0.43, 0.45, 0.45); ctx.fill();
  ctx.strokeStyle = 'rgba(255,201,156,.22)'; ctx.lineWidth = 0.025;
  ctx.beginPath(); ctx.moveTo(-0.37, -0.34); ctx.quadraticCurveTo(-0.31, -0.50, -0.11, -0.49); ctx.stroke();
  const y = -0.70 + (p.listening ? -0.06 : 0);
  ctx.fillStyle = skin; ctx.fillRect(-0.08, y + 0.10, 0.16, 0.16);
  ellipse(ctx, 0, y, 0.19, 0.23, skin);
  ellipse(ctx, -0.014, y - 0.04, 0.195, person.look === 0 ? 0.25 : 0.195, hair[person.look]);
  if (person.look === 2) ellipse(ctx, -0.13, y - 0.18, 0.11, 0.10, hair[2]);
  if (person.look === 0) ellipse(ctx, 0.12, y + 0.10, 0.12, 0.26, hair[0]);
  ctx.restore();
}

/** Mount on a positioned host. No media, document-wide styles or event bindings are installed. */
export function mountCrowd(host, { preset = 'your-turn', seed = 41 } = {}) {
  if (!(host instanceof HTMLElement) || getComputedStyle(host).position === 'static') {
    throw new TypeError('mountCrowd needs a positioned HTML container');
  }
  let recipe = getPreset(preset), state = resting;
  const people = makeAudience(seed), canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:absolute;inset:auto 0 0;width:100%;height:30%;pointer-events:none;z-index:2';
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is not available');
  host.append(canvas);
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  let epoch = performance.now(), paused = preference.matches, visible = true, frame = 0;
  let last = { state, recipe, beat: 0 };
  const beatAt = time => (time - epoch) * recipe.bpm / 60000;

  function draw() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(devicePixelRatio, 2), px = Math.round(w * dpr), py = Math.round(h * dpr);
    if (canvas.width !== px || canvas.height !== py) { canvas.width = px; canvas.height = py; }
    ctx.setTransform(px / w, 0, 0, py / h, 0, 0); ctx.clearRect(0, 0, w, h);
    for (const person of people) figure(ctx, person, pose(person, last.recipe, last.state, last.beat), w, h);
  }
  function refresh() {
    cancelAnimationFrame(frame);
    if (!visible) return;
    if (!paused) last = { state, recipe, beat: beatAt(performance.now()) };
    draw();
    if (!paused && state.engaged) frame = requestAnimationFrame(refresh);
  }
  function setPaused(value) {
    paused = Boolean(value);
    refresh();
  }
  function onPreference(event) { if (event.matches) setPaused(true); }
  const observer = new ResizeObserver(refresh);
  observer.observe(host);
  preference.addEventListener('change', onPreference);
  refresh();

  return {
    get paused() { return paused; },
    get visible() { return visible; },
    cue(action) {
      const next = applyCue(state, action, beatAt(performance.now())), changed = next !== state;
      state = next;
      if (!paused && changed) refresh();
      return changed;
    },
    setPreset(id) {
      recipe = getPreset(id); state = resting; epoch = performance.now();
      last = { state, recipe, beat: 0 }; refresh();
    },
    setPaused,
    setVisible(value) { visible = Boolean(value); canvas.hidden = !visible; refresh(); },
    dispose() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      preference.removeEventListener('change', onPreference);
      canvas.remove();
    },
  };
}
