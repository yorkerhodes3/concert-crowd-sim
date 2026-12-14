import { compileScore, scoreActions, scoreFrame, starterScore } from '../crowd/score.js';
import { scoreView } from '../crowd/score-view.js';
import { parseReference, referencePlayer } from './reference.js';
import { connectPresentation } from './presentation.js';
import { connectLiveDesk } from './live-desk.js';

const el = id => document.getElementById(id);
const clock = seconds => `${Math.floor(seconds / 60)}:${(Math.floor(seconds * 10) % 600 / 10).toFixed(1).padStart(4, '0')}`;
const viewNames = { rail: 'Rail close', wide: 'Rear wide', floor: 'Raised floor' };
let presentation, liveDesk, appliedJSON, pad;
let original, score, rawScore, draw, position = 0, rate = 1, silent = false, anchorTime = 0, anchorPosition = 0;
let media = null, source = null, generation = 0, pairing = null, seekRequest = null, endHandled = false;
let passage = 0, prevChapter = -1, prevLayers = '', previousPaint = -1, previousUI = -1, dirty = true;
const notice = message => { el('notice').textContent = message; };
const message = error => error instanceof Error ? error.message : String(error);
const running = () => media ? ['playing', 'buffering'].includes(media.state) : silent;
const mediaDuration = () => Number.isFinite(media?.duration) && media.duration > 0 ? media.duration : null;
const length = () => Math.min(score.duration, mediaDuration() ?? score.duration);

function install(raw, compiled = compileScore(raw)) {
  rawScore = raw; score = compiled; draw = scoreView(el('cast'), score.seed);
  pad?.reset();
  el('score-title').textContent = score.title;
  el('score-meta').textContent = `${score.cues.length} cues · ${score.chapters.length} passages · seed ${score.seed}`;
  el('editor').value = appliedJSON = JSON.stringify(raw, null, 2);
  paintRibbon();
  const index = el('chapters');
  index.replaceChildren(...score.chapters.map(m => {
    const b = document.createElement('button'), t = document.createElement('time');
    b.type = 'button'; t.textContent = clock(m.at).slice(0, -2);
    b.append(t, document.createTextNode(m.title));
    b.addEventListener('click', () => seek(m.at, true));
    return b;
  }));
  el('connect').disabled = !raw.reference; el('connect').textContent = raw.reference ? 'Load reference player' : 'No linked reference';
  prevChapter = -1; prevLayers = ''; el('layers').replaceChildren(); dirty = true;
  previousPaint = previousUI = -1; passage = 0;
  liveDesk?.reset();
}

function paintRibbon() {
  const lanes = [], ribbon = el('ribbon'), tones = { all: '#c5b7d4', left: '#efb288', center: '#9abfc2', right: '#e4c474' };
  ribbon.replaceChildren(...score.cues.map(c => {
    let lane = lanes.findIndex(end => end <= c.start);
    if (lane < 0) lane = lanes.length;
    lanes[lane] = c.end;
    const bar = document.createElement('i'), span = c.end - c.start;
    bar.style.cssText = `left:${100*c.start/score.duration}%;width:${100*span/score.duration}%;top:${2+5*Math.min(lane,6)}px;--tone:${tones[c.section]}`;
    updateRibbonFades(bar, c);
    return bar;
  }));
  ribbon.style.height = `${4 + 5 * Math.min(lanes.length, 7)}px`;
}

function updateRibbonFades(bar, cue) {
  const span = cue.end - cue.start;
  bar.style.setProperty('--attack', `${100 * cue.fadeIn / span}%`);
  bar.style.setProperty('--release', `${100 * (1 - cue.fadeOut / span)}%`);
}

function commitLive(edit) {
  if (el('editor').value !== appliedJSON) {
    throw new Error('You have an unapplied JSON draft. Apply it under Rewire the score or restore the active JSON before editing live.');
  }
  const raw = edit(rawScore), compiled = compileScore(raw), json = JSON.stringify(raw, null, 2);
  if (new Blob([json]).size > 262144) throw new RangeError('Cue sheets must be at most 256 KiB.');
  // Only fades, strength and annotations changed: keep the clock, loop range, cast and media instance.
  for (const c of compiled.cues) {
    const old = score.cues[c.id];
    if (c.fadeIn !== old.fadeIn || c.fadeOut !== old.fadeOut) updateRibbonFades(el('ribbon').children[c.id], c);
  }
  rawScore = raw; score = compiled; el('editor').value = appliedJSON = json;
  prevLayers = ''; paint(readTime(), true);
}

function range() {
  const end = length();
  if (el('repeat').value !== 'passage') return [0, end];
  if (score.chapters[passage].at >= end) passage = scoreFrame(score, Math.max(0, end - 0.01)).chapter.index;
  return [score.chapters[passage].at, Math.min(end, score.chapters[passage + 1]?.at ?? end)];
}
function setAnchor(t) { anchorPosition = t; anchorTime = performance.now(); }
function readTime() {
  if (!media) return anchorPosition + (silent ? (performance.now() - anchorTime) * rate / 1000 : 0);
  if (!media.ready) return position;
  const t = media.time;
  if (seekRequest) {
    if (Math.abs(t - seekRequest.time) < 0.25 || performance.now() > seekRequest.deadline) seekRequest = null;
    else return seekRequest.time;
  }
  return Number.isFinite(t) ? t : position;
}
function paint(t, force = false) {
  position = Math.max(0, Math.min(length(), t));
  const frame = scoreFrame(score, position), m = frame.chapter;
  if (force || dirty || previousPaint !== position) {
    draw(pad ? pad.mix(frame) : frame, el('view').value); previousPaint = position; dirty = false;
  }
  const tenth = Math.floor(position * 10);
  if (!force && previousUI === tenth && prevChapter === m.index) return;
  previousUI = tenth;
  el('time').textContent = clock(position); el('length').textContent = clock(length());
  el('seek').max = String(length()); el('seek').value = String(position);
  el('seek').setAttribute('aria-valuetext', `${clock(position)} of ${clock(length())}`);
  el('ribbon').style.setProperty('--head', `${100*position/score.duration}%`);
  el('beat-readout').textContent = frame.bpm === null ? 'Unmetered · phase held' :
    `${frame.bpm} BPM · beat ${(frame.beat + 1).toFixed(2)}`;
  const view = el('view').value;
  el('view-label').textContent = viewNames[view === 'script' ? m.view : view];
  const [a, b] = range();
  el('loop-range').textContent = el('repeat').value === 'off' ? 'One pass' : `Loop ${clock(a)} – ${clock(b)}`;
  if (m.index !== prevChapter) {
    prevChapter = m.index;
    el('passage-id').textContent = `Passage ${String(m.index + 1).padStart(2, '0')} / ${score.chapters.length}`;
    el('passage-title').textContent = m.title;
    el('observe').textContent = m.observe ?? 'Authored rehearsal passage; no source observation supplied.';
    el('compare-note').textContent = m.compare ?? 'Compare the onset, peak, participation and release.';
    el('limit').textContent = m.limit ?? 'Verify against your own edit before treating this timing as a match.';
    for (const [i, button] of [...el('chapters').children].entries()) button.setAttribute('aria-current', String(i === m.index));
  }
  const key = frame.layers.map(l => l.cue.id).join(',') || 'rest';
  if (key !== prevLayers) {
    prevLayers = key;
    el('layers').replaceChildren(...frame.layers.map(({ cue }) => {
      const row = document.createElement('div'), target = cue.section + (cue.row === undefined ? '' : ` / row ${cue.row}`);
      const label = `${cue.action} · ${target} · ${Math.round(cue.share * 100)}%`, meter = document.createElement('meter');
      row.className = 'layer'; meter.min = 0; meter.max = 1; meter.setAttribute('aria-label', `${label} envelope`);
      row.title = `${clock(cue.start)} – ${clock(cue.end)} · fades ${cue.fadeIn}s / ${cue.fadeOut}s · ${cue.rate}× beat`;
      row.append(document.createTextNode(label), meter); return row;
    }));
    if (!frame.layers.length) el('layers').textContent = 'Rest · breathing only';
  }
  frame.layers.forEach(({ weight }, i) => { el('layers').children[i].lastChild.value = weight; });
  if (source?.kind === 'youtube' || (!source && rawScore.reference?.startsWith('https://www.youtube.com/watch?'))) {
    const url = new URL(source?.url ?? rawScore.reference); url.searchParams.set('t', `${Math.floor(position)}s`);
    el('original').href = url.href; el('original').hidden = false;
  } else el('original').hidden = true;
}
function syncControls() {
  el('play').disabled = Boolean(media && !media.ready);
  el('seek').disabled = el('play').disabled; el('speed').disabled = el('play').disabled;
  el('play').textContent = running() ? 'Pause' : media ? 'Play both' : 'Play score';
  el('clock-mode').textContent = media ? `Reference clock · ${media.state}` : 'Score clock';
  el('reference-badge').textContent = media ? media.state : 'Not connected';
  el('back-step').disabled = el('next-step').disabled = el('play').disabled;
  el('detach').hidden = !media;
  presentation?.setSource(source?.kind ?? null, Boolean(media?.ready));
}
function seek(t, selectPassage = false) {
  t = Math.max(0, Math.min(length(), t));
  if (selectPassage) passage = scoreFrame(score, Math.min(t, Math.max(0, length() - 0.001))).chapter.index;
  endHandled = false;
  if (media) {
    if (!media.ready) { notice('Wait for the reference or disconnect to seek with the score clock.'); return; }
    if (source.kind === 'youtube') seekRequest = { time: t, deadline: performance.now() + 2000 };
    media.seek(t);
  } else setAnchor(t);
  pad?.reset();
  paint(t, true);
}
function pause() {
  const t = readTime();
  silent = false;
  if (media) media.pause(); else setAnchor(t);
  paint(t, true); syncControls();
}
async function play() {
  const [start, end] = range();
  if (position >= end - 0.002 || position < start) seek(start);
  endHandled = false;
  try {
    if (media) await media.play();
    else { setAnchor(position); silent = true; }
    syncControls();
  } catch (error) { notice(`Playback didn't start: ${message(error)}`); syncControls(); }
}
function disconnect(announce = true) {
  const t = media?.ready ? readTime() : position;
  generation++; media?.dispose(); media = source = pairing = seekRequest = null;
  silent = false; rate = 1; el('speed').value = '1';
  el('standby').hidden = false; el('source-name').textContent = 'Score only · reference disconnected';
  setAnchor(t); pad?.reset(); syncControls(); paint(t, true);
  if (announce) notice('Reference disconnected. The score is paused at the same position.');
}
function acceptDuration() {
  const d = mediaDuration();
  if (!d || !pairing) return;
  const pair = pairing; pairing = null;
  if (pair.mode === 'starter') {
    install(starterScore(d, `Control reel · ${source.label}`, source.kind === 'youtube' ? source.url : undefined));
    el('editor-status').textContent = 'New duration-matched starter. Tempo and gestures are examples, not detected from the video.';
  }
  seek(pair.mode === 'starter' ? 0 : pair.at, true);
  const mismatch = Math.abs(d - score.duration) > 0.5;
  notice(mismatch ? `Different lengths: reference ${clock(d)}, score ${clock(score.duration)}. Comparing only the shared ${clock(length())}.` :
    pair.mode === 'starter' ? 'Starter score fitted to the video. Edit its tempo and cues for this concert.' :
    'Reference linked. Both panes now use the player position, including pause and seek.');
}
function attach(input, mode) {
  disconnect(false);
  if (input.kind === 'youtube') pad?.dispose();
  const token = generation; source = input; pairing = { mode, at: position }; endHandled = false;
  el('standby').hidden = true; el('source-name').textContent = input.label;
  notice(input.kind === 'youtube' ? 'Loading the official YouTube player…' : 'Waiting for video metadata…');
  media = referencePlayer(el('media-host'), input, (state, detail) => {
    if (token !== generation) return;
    if (detail) notice(detail);
    if (state === 'error') { pairing = null; pad?.dispose(); }
    if (state === 'playing') endHandled = false;
    if (state !== 'error') acceptDuration();
    syncControls();
  }, mode === 'keep' ? position : 0, () => pad?.reset());
  syncControls(); paint(position, true);
}

let lastTick = 0;
function tick(now) {
  if (now - lastTick >= 1000 / 30 || dirty) {
    lastTick = now; acceptDuration();
    if (media?.ready && Number.isFinite(media.rate) && media.rate !== rate) {
      rate = media.rate; el('speed').value = String(rate);
    }
    const [start, end] = range(), t = readTime(), sourceEnd = mediaDuration();
    const ended = media?.state === 'ended';
    // At physical EOF the final time can arrive before the queued pause/ended events.
    // Seek early for a passage boundary, but let ended own the media restart.
    const crossed = running() && t >= end && (sourceEnd === null || t < sourceEnd);
    if (!seekRequest && !endHandled && (crossed || ended)) {
      if (el('repeat').value === 'off') {
        pause(); if (media && t > end + 0.01) media.seek(end); else if (!media) setAnchor(end);
        endHandled = true; paint(end, true);
      } else {
        const next = media ? start : start + (Math.max(0, t - start) % (end - start));
        seek(next); if (ended) void play();
      }
    } else paint(t);
  }
  requestAnimationFrame(tick);
}

function reset(raw) {
  const valid = compileScore(raw); // A rejected edit must not interrupt playback or replace the last usable score.
  disconnect(false); install(raw, valid); seek(0, true); syncControls();
  notice('Score ready. Play it silently or load a reference.');
  el('editor-status').textContent = 'Active score replaced; previous reference disconnected.';
}
function download(value, name) {
  const blob = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a'); a.href = blob; a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(blob), 1000);
}
function filename(title) { return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'concert'; }
function draft(value) {
  if (new Blob([value]).size > 262144) throw new RangeError('Cue sheets must be at most 256 KiB.');
  return JSON.parse(value);
}
function applyJSON(value, previewHere = false) {
  const raw = draft(value), compiled = compileScore(raw), at = previewHere ? position : 0;
  const keep = Boolean(media?.ready);
  if (keep && raw.reference && raw.reference !== source.url && el('pairing').value !== 'keep') {
    throw new Error('This score names a different edit. Disconnect the reference or explicitly choose “Keep this score” to compare them.');
  }
  if (media && !keep) disconnect(false); else pause();
  install(raw, compiled); pairing = null;
  seek(at, true); syncControls();
  el('editor-status').textContent = `Applied ${compiled.cues.length} cues. Paused at ${clock(position)}.`;
  notice(keep ? `Edited score paired with current reference; shared span ${clock(length())}.` : 'Edited score ready.');
}
function events() {
  presentation = connectPresentation(() => disconnect());
  el('pad-invite').onclick = async () => {
    const button = el('pad-invite'); button.disabled = true;
    try {
      pad ??= await (await import('../pad/host-desk.js')).openPadDesk({
        sourceScore: original,
        clock: () => {
          const { time, beat, bpm } = scoreFrame(score, Math.min(length(), readTime()));
          return { time, beat, bpm, playing: media ? media.state === 'playing' : silent, seed: score.seed };
        }, invalidate: () => { dirty = true; },
      });
      if (source?.kind === 'youtube') throw new Error('Use Score only or a permitted native video for the remote pad.');
      if (media && !media.ready) throw new Error('Wait for a ready native video or disconnect it to use the score clock.');
      pad.invite();
    } catch (error) { el('pad-status').textContent = `Not paired: ${message(error)}`; button.disabled = false; el('pad-broker').disabled = false; }
  };
  window.addEventListener('pagehide', () => pad?.dispose());
  const saveScore = () => download(rawScore, filename(score.title) + '.json');
  liveDesk = connectLiveDesk({
    scoreNow: () => score, frameNow: () => scoreFrame(score, Math.min(length(), readTime())),
    sourceName: () => source?.label ?? 'score only', commit: commitLive, saveScore,
    saveLog: notes => download(notes, 'crowd-comparison-notes.json'), jump: t => { pause(); seek(t, true); }, clock,
  });
  el('play').addEventListener('click', () => { if (running()) pause(); else void play(); });
  el('seek').addEventListener('input', () => seek(Number(el('seek').value), true));
  for (const [id, delta] of [['back-step', -0.25], ['next-step', 0.25]]) {
    el(id).addEventListener('click', () => { pause(); seek(position + delta, true); });
  }
  el('repeat').addEventListener('change', () => { passage = scoreFrame(score, position).chapter.index; paint(position, true); });
  el('speed').addEventListener('change', () => {
    const next = Number(el('speed').value), t = readTime();
    try { if (media) media.setRate(next); else setAnchor(t); rate = next; }
    catch (error) { el('speed').value = String(rate); notice(message(error)); }
  });
  el('view').addEventListener('change', () => paint(position, true));
  el('connect').addEventListener('click', () => {
    try { attach(parseReference(rawScore.reference), 'keep'); } catch (error) { notice(message(error)); }
  });
  el('load-url').addEventListener('click', () => {
    try { attach(parseReference(el('url').value.trim()), el('pairing').value); } catch (error) { notice(message(error)); }
  });
  el('file').addEventListener('change', () => {
    const file = el('file').files[0];
    if (file) attach({ kind: 'file', file, label: file.name }, el('pairing').value);
    el('file').value = '';
  });
  el('detach').addEventListener('click', () => disconnect());
  el('reference-score').addEventListener('click', () => reset(original));
  el('control-score').addEventListener('click', () => reset(starterScore()));
  const picker = el('spot-action');
  for (const action of scoreActions) picker.add(new Option(action.replaceAll('-', ' '), action));
  el('spot').addEventListener('click', () => {
    try {
      const raw = draft(el('editor').value), start = Math.round(position * 100) / 100;
      compileScore(raw);
      const span = el('span').valueAsNumber, end = Math.min(raw.duration, start + span);
      if (!Number.isFinite(span) || span <= 0 || end <= start) throw new Error('Choose a positive length and a time before the end of the draft.');
      const cue = { start, end, action: picker.value, section: el('spot-section').value,
        fadeIn: el('attack').valueAsNumber, fadeOut: el('release').valueAsNumber };
      raw.cues.push(cue); raw.cues.sort((a, b) => a.start - b.start);
      compileScore(raw);
      el('editor').value = JSON.stringify(raw, null, 2);
      el('spot-status').textContent = `${cue.action} added to draft at ${clock(start)}. Apply to preview the handoff.`;
    } catch (error) { el('spot-status').textContent = `Not added: ${message(error)}`; }
  });
  el('empty-draft').addEventListener('click', () => {
    el('editor').value = JSON.stringify({ ...rawScore, chapters: [{ at: 0, title: 'Opening' }], cues: [] }, null, 2);
    el('spot-status').textContent = 'Empty cue draft; duration, tempo and notes are retained. The active score is unchanged.';
  });
  el('save-score').addEventListener('click', saveScore);
  el('restore-draft').addEventListener('click', () => {
    el('editor').value = appliedJSON;
    el('editor-status').textContent = 'Draft replaced with the active JSON. Playback is unchanged.';
  });
  el('apply').addEventListener('click', () => {
    try { applyJSON(el('editor').value, true); } catch (error) { el('editor-status').textContent = `Not applied: ${message(error)}`; }
  });
  el('score-file').addEventListener('change', async () => {
    const file = el('score-file').files[0]; if (!file) return;
    try {
      if (file.size > 262144) throw new RangeError('Cue sheets must be at most 256 KiB.');
      applyJSON(await file.text());
    } catch (error) { el('editor-status').textContent = `Not imported: ${message(error)}`; }
    el('score-file').value = '';
  });
  new ResizeObserver(() => { dirty = true; }).observe(el('cast'));
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', e => { if (e.matches) pause(); });
}

try {
  const response = await fetch(new URL('../scores/herop.json', import.meta.url));
  if (!response.ok) throw new Error(`Score request failed (${response.status}).`);
  original = await response.json(); install(original); events(); setAnchor(0); syncControls(); paint(0, true);
  notice('Paused at the first frame. Play the score alone, or load the reference for a linked comparison.');
  requestAnimationFrame(tick);
} catch (error) { notice(`Comparison unavailable: ${message(error)} Serve the site over HTTP, not file://.`); }
