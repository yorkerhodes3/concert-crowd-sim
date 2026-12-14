// SPDX-License-Identifier: MIT
import { loadBank } from './bank.js';
import { defaultBroker, pairPeer } from './peer.js';
import { exactKeys } from './mixer.js';

const el = id => document.getElementById(id);
const controls = [], pending = new Map(), faders = new Set();
let bank, peer, state, sequence = 0, compatible = false, faderTimer;
function readInvite() {
  if (peer) return;
  const invite = new URLSearchParams(location.hash.slice(1));
  el('broker').value = invite.get('broker') ?? defaultBroker(); el('code').value = invite.get('code') ?? '';
}
readInvite(); window.addEventListener('hashchange', readInvite);
const laneAt = lane => state?.lanes.find(l => l.lane === lane);
function clearQueue() { pending.clear(); faders.clear(); clearTimeout(faderTimer); faderTimer = null; }
function paint() {
  document.body.classList.toggle('armed', Boolean(state));
  for (const [i, { button, text, gain, value }] of controls.entries()) {
    const lane = laneAt(i);
    button.disabled = gain.disabled = !state;
    button.setAttribute('aria-pressed', String(Boolean(lane && lane.status !== 'releasing')));
    text.textContent = pending.has(i) ? 'Sent · awaiting ACK' : (lane?.status ?? 'off');
    if (lane && !faders.has(i) && !pending.has(i)) gain.value = lane.gain;
    value.value = `${Math.round(gain.valueAsNumber * 100)}%`;
  }
  el('stop').disabled = !state;
  el('meter').value = state ? `${state.clock.playing ? 'Playing' : 'Paused'} · ${state.clock.time.toFixed(1)} s · ${
    state.clock.bpm === null ? 'unmetered' : `beat ${(state.clock.beat + 1).toFixed(2)}`}` : 'No receiver clock';
}
function command(type, fields = {}) {
  if (!state) return;
  const seq = ++sequence;
  try {
    peer.send({ wire: 1, type, run: state.run, epoch: state.epoch, pack: bank.digest, seq, ...fields });
    if (fields.lane !== undefined) pending.set(fields.lane, seq);
    paint();
  } catch (error) { peer.close(`Command not sent: ${error.message}`); }
}
function laneSet(lane, mode) {
  command('lane.set', { lane, clip: bank.pads[lane].id, mode, gain: controls[lane].gain.valueAsNumber, grid: el('grid').value });
}
function flushFader() {
  faderTimer = null;
  const i = faders.values().next().value;
  if (i === undefined) return;
  faders.delete(i);
  if (state && laneAt(i) && laneAt(i).status !== 'releasing') laneSet(i, 'loop');
  if (faders.size) faderTimer = setTimeout(flushFader, 55);
}
function build() {
  for (const [lane, p] of bank.pads.entries()) {
    const card = document.createElement('article'), button = document.createElement('button'), text = document.createElement('span');
    button.id = `slot-${lane}`; button.type = 'button'; button.append(p.name, text);
    const label = document.createElement('label'), gain = document.createElement('input'), value = document.createElement('output');
    gain.type = 'range'; gain.min = 0; gain.max = 1; gain.step = 0.05; gain.value = 1; gain.setAttribute('aria-label', `${p.name} gain`);
    label.append('Gain', gain, value); card.append(button, label); el('bank').append(card);
    controls.push({ button, text, gain, value });
    button.onclick = () => {
      if (pending.has(lane)) return;
      faders.delete(lane);
      laneSet(lane, laneAt(lane) && laneAt(lane).status !== 'releasing' ? 'off' : 'loop');
    };
    gain.oninput = () => {
      value.value = `${Math.round(gain.valueAsNumber * 100)}%`;
      if (!laneAt(lane) || laneAt(lane).status === 'releasing') return;
      faders.add(lane);
      if (!faderTimer) faderTimer = setTimeout(flushFader, 55);
    };
  }
  paint();
}
function receive(p) {
  if (p.type === 'hello' && !compatible) {
    if (!exactKeys(p, ['wire','type','score','pack']) || p.score !== 1 || p.pack !== bank.digest) throw new Error('Pad pack mismatch. Use matching copies on both devices.');
    compatible = true; return;
  }
  if (p.type === 'error' && exactKeys(p, ['wire','type','detail']) && typeof p.detail === 'string') {
    clearQueue(); el('status').textContent = `Cue not applied: ${p.detail}`; paint(); return;
  }
  if (!compatible || !exactKeys(p, ['wire','type','run','epoch','seq','pack','seed','clock','lanes']) ||
      p.type !== 'state' || p.pack !== bank.digest || typeof p.run !== 'string' ||
      !Number.isSafeInteger(p.epoch) || p.epoch < 0 || !Number.isSafeInteger(p.seq) || p.seq < 0 || !Number.isSafeInteger(p.seed) ||
      !exactKeys(p.clock, ['time','beat','bpm','playing']) ||
      !Number.isFinite(p.clock?.time) || !Number.isFinite(p.clock.beat) || typeof p.clock.playing !== 'boolean' ||
      !(p.clock.bpm === null || Number.isFinite(p.clock.bpm) && p.clock.bpm > 0) || !Array.isArray(p.lanes) || p.lanes.length > 8 ||
      p.lanes.some(l => !exactKeys(l, ['lane','clip','anchor','gain','status']) || !Number.isInteger(l.lane) || !bank.pads[l.lane] || bank.pads[l.lane].id !== l.clip ||
        !Number.isFinite(l.anchor) || !Number.isFinite(l.gain) || l.gain < 0 || l.gain > 1 || !['queued','playing','releasing'].includes(l.status)) ||
      new Set(p.lanes.map(l => l.lane)).size !== p.lanes.length) throw new Error('Invalid receiver snapshot. Re-pair with matching builds.');
  if (state && (p.run !== state.run || p.epoch < state.epoch || p.epoch === state.epoch && p.seq < state.seq)) throw new Error('Out-of-order receiver snapshot.');
  if (!state || p.epoch !== state.epoch) {
    clearQueue(); sequence = p.seq; el('status').textContent = state ? 'New host take. Remote lanes cleared.' : 'Armed by receiver. Pads are live.';
  }
  state = p;
  for (const [i, n] of pending) if (n <= p.seq) pending.delete(i);
  paint();
}
function disconnected(detail) {
  peer = state = null; compatible = false; clearQueue(); el('words').textContent = el('route').textContent = '';
  el('status').textContent = detail; el('join-fields').disabled = false; el('leave').hidden = true; paint();
}
el('pair-form').onsubmit = e => {
  e.preventDefault();
  if (!bank || peer) return;
  el('join-fields').disabled = true; el('leave').hidden = false; el('status').textContent = 'Finding the receiver…';
  try {
    peer = pairPeer({ broker: el('broker').value, code: el('code').value.trim().toUpperCase(),
      onOpen(words) {
        el('words').textContent = `Compare: ${words}`; el('status').textContent = 'Compare these words with the receiver. Waiting for host approval.';
        peer.send({ wire: 1, type: 'hello', score: 1, pack: bank.digest });
      }, onMessage: receive, onRoute: route => { el('route').textContent = `Route: ${route}`; }, onClose: disconnected,
    });
  } catch (error) { disconnected(error.message); }
};
el('stop').onclick = () => { clearQueue(); command('pads.stop'); };
el('leave').onclick = () => peer?.close('Disconnected. Request a fresh invitation to play again.');
window.addEventListener('pagehide', () => peer?.close());
try {
  bank = await loadBank(); build(); el('join').disabled = false;
  el('status').textContent = 'Check the broker address with your host, then join.';
} catch (error) { el('status').textContent = `Pad unavailable: ${error.message} Use HTTPS or localhost.`; }
