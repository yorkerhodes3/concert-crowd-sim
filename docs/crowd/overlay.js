// SPDX-License-Identifier: MIT
import { getPreset } from './presets.js';
import { applyCue, cueAt, makeAudience, pose, resting } from './model.js';
import { drawFocus, drawRig, ellipse, place } from './spatial-view.js';

const coats = ['#232031', '#313044', '#352630', '#192532'];
const heads = ['#ab795f', '#785044', '#b98965', '#624039'];
const hair = ['#34242c', '#51342d', '#91644b', '#1d1b28'];

function arm(ctx, side, elbowX, elbowY, handX, handY, shirt, skin) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 0.13; ctx.strokeStyle = shirt;
  ctx.beginPath(); ctx.moveTo(side * 0.20, -0.45); ctx.lineTo(elbowX, elbowY); ctx.stroke();
  ctx.lineWidth = 0.095; ctx.strokeStyle = skin;
  ctx.beginPath(); ctx.moveTo(elbowX, elbowY); ctx.lineTo(handX, handY); ctx.stroke();
  ellipse(ctx, handX, handY, 0.083, 0.105, skin);
}

function waveArm(ctx, side, lift, phase, shirt, skin) {
  if (lift <= 0) return;
  const spread = (1 + Math.sin(phase + side)) / 2;
  arm(ctx, side, side * (0.39 + (0.08 + 0.28 * spread) * lift), -0.20 - (0.74 - 0.24 * spread) * lift,
    side * (0.35 + (0.03 + 0.64 * spread) * lift), -0.15 - (1.36 - 0.23 * spread) * lift, shirt, skin);
}

function figure(ctx, person, p, site, fullBody) {
  const unit = site.unit * person.build;
  ctx.save();
  ctx.translate(site.x, site.base - unit * (p.jump + p.bob));
  ctx.scale(unit, unit);
  ctx.rotate(p.lean);
  const shirt = coats[person.shade], skin = heads[person.shade], side = person.hand;
  if (fullBody) {
    ctx.strokeStyle = shirt; ctx.lineWidth = 0.14; ctx.lineCap = 'round';
    for (const foot of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(foot * 0.15, 0.26); ctx.lineTo(foot * 0.18, 0.90); ctx.stroke();
    }
  }
  if (p.gesture === 'wave') {
    waveArm(ctx, -1, p.leftLift, person.phase, shirt, skin);
    waveArm(ctx, 1, p.rightLift, person.phase, shirt, skin);
  } else if (p.lift > 0) {
    const elbowX = 0.39 + 0.12 * p.lift, elbowY = -0.20 - 0.34 * p.lift;
    const handX = p.quiet ? 0.38 - 0.21 * p.lift : 0.35 + 0.23 * p.lift;
    const handY = -0.15 - (p.quiet ? 0.43 : 1.28) * p.lift;
    arm(ctx, side, side * elbowX, elbowY, side * handX, handY, shirt, skin);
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
  const facing = p.facing;
  ellipse(ctx, facing ? -0.07 * facing : -0.014, y - 0.04, facing ? 0.145 : 0.195,
    person.look === 0 ? 0.25 : 0.195, hair[person.look]);
  if (person.look === 2) ellipse(ctx, -0.13 * (facing || 1), y - 0.18, 0.11, 0.10, hair[2]);
  if (person.look === 0) ellipse(ctx, facing ? -0.12 * facing : 0.12, y + 0.10, 0.12, 0.26, hair[0]);
  if (facing) {
    ellipse(ctx, 0.18 * facing, y, 0.055, 0.041, skin);
    ellipse(ctx, 0.135 * facing, y - 0.071, 0.017, 0.018, '#291e27');
    if (p.gesture === 'chant') {
      ellipse(ctx, 0.15 * facing, y + 0.078, 0.035, 0.009 + 0.045 * p.mouth, '#4c2530');
      arm(ctx, facing, 0.49 * facing, -0.43, (0.29 + 0.04 * p.mouth) * facing, y + 0.07, shirt, skin);
    }
  }
  ctx.restore();
}

function chantCaption(ctx, group, w, h) {
  const x = w * (group.sender === 'left' ? 1 / 6 : 5 / 6), font = Math.min(14, h * 0.2, w * 0.055);
  ctx.font = `bold ${font}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const width = ctx.measureText(group.words).width + font;
  ctx.fillStyle = '#292432';
  ctx.beginPath();
  ctx.roundRect(x - width / 2, 1, width, font * 1.55, font * 0.45);
  ctx.fill();
  ctx.fillStyle = '#ffdbab';
  ctx.fillText(group.words, x, 1 + font * 0.76);
}

/** Mount on a positioned host. No media, document-wide styles or event bindings are installed. */
export function mountCrowd(host, { preset = 'your-turn', seed = 41, showFocus = false } = {}) {
  if (!(host instanceof HTMLElement) || getComputedStyle(host).position === 'static') {
    throw new TypeError('mountCrowd needs a positioned HTML container');
  }
  let recipe = getPreset(preset), state = resting, camera = 'rear';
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
    const group = cueAt(last.state.group, last.beat);
    // Scale figures and row spacing together; tall stages enlarge people, not the gaps between rows.
    const band = Math.min(h, (w + 2 * h) * 0.12);
    const figures = people.map(person => {
      const body = pose(person, last.recipe, last.state, last.beat, group);
      return { person, body, site: place(body.spatial?.root ?? person.home, person, camera, w, h, band) };
    });
    if (camera === 'floor' || group?.kind === 'motion') figures.sort((a, b) => a.site.depth - b.site.depth);
    for (const { person, body, site } of figures) {
      if (body.spatial) drawRig(ctx, person, body.spatial, site, camera, coats[person.shade], heads[person.shade], hair[person.look]);
      else figure(ctx, person, body, site, camera === 'floor');
    }
    if (showFocus && group?.focus) drawFocus(ctx, group, camera, w, h, band);
    if (group?.kind === 'chant') chantCaption(ctx, group, w, h);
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
    get wavePace() { return state.group?.kind === 'wave' ? state.group.beatsPerCrossing : null; },
    get activeMotion() { return state.group?.kind === 'motion' && state.group.stopBeat === null ? state.group.name : null; },
    cue(action, options) {
      const next = applyCue(state, action, beatAt(performance.now()), options), changed = next !== state;
      state = next;
      if (!paused && changed) refresh();
      return changed;
    },
    setPreset(id) {
      recipe = getPreset(id); state = resting; epoch = performance.now();
      last = { state, recipe, beat: 0 }; refresh();
    },
    setCamera(view) {
      if (view !== 'rear' && view !== 'floor') throw new RangeError('Camera must be rear or floor');
      camera = view; refresh();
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
