// SPDX-License-Identifier: MIT
import { loadBank } from './bank.js';
import { createMixer, exactKeys } from './mixer.js';
import { pairPeer } from './peer.js';

/** Call from an explicit Pair action, never on page load. The host owns transport and drawing. */
export async function createPadReceiver({ clock, onStatus, invalidate, sourceScore, iceServers = [] }) {
  const bank = await loadBank(sourceScore), mixer = createMixer(bank);
  let link, timer, status = { phase: 'idle' };
  const report = fields => { status = { ...status, ...fields }; onStatus(status); };
  function readClock() {
    const c = clock();
    if (!c || !Number.isFinite(c.time) || c.time < 0 || !Number.isFinite(c.beat) ||
        !(c.bpm === null || Number.isFinite(c.bpm) && c.bpm > 0) || !Number.isSafeInteger(c.seed) || typeof c.playing !== 'boolean') {
      throw new TypeError('The host must supply valid media seconds, beat, BPM or null, playing state and cast seed.');
    }
    return c;
  }
  function snapshot() {
    if (status.phase !== 'armed') return false;
    let state;
    try { state = mixer.snapshot(readClock()); link.send(state); }
    catch (error) { link.close(`Pad disarmed: ${error.message}`); return true; }
    report({ state });
    return true;
  }
  function reset() { mixer.reset(); invalidate(); snapshot(); }
  function invite(broker) {
    link?.close('Replaced by a new invitation.');
    mixer.reset();
    link = pairPeer({ broker, iceServers,
      onInvite: code => report({ phase: 'invited', code, detail: 'Single use. Expires in two minutes.' }),
      onOpen(words) {
        report({ phase: 'checking', code: null, words, detail: 'Checking the local pad packs.' });
        link.send({ wire: 1, type: 'hello', score: 1, pack: bank.digest });
        timer = setTimeout(() => link.close('Verification expired. Create a fresh invitation.'), 120_000);
      },
      onMessage(packet) {
        if (status.phase === 'checking' && packet.type === 'hello') {
          if (!exactKeys(packet, ['wire','type','score','pack']) || packet.pack !== bank.digest || packet.score !== 1) {
            throw new Error('Pad pack or score version mismatch. Reload matching builds on both devices.');
          }
          report({ phase: 'verify', detail: 'Read the six words on both screens. Arm only if they match.' }); return;
        }
        if (status.phase !== 'armed') throw new Error('Input received before the host armed the pad.');
        try { mixer.apply(packet, readClock()); invalidate(); }
        catch (error) {
          if (!(error instanceof RangeError)) throw error;
          link.send({ wire: 1, type: 'error', detail: error.message }); report({ detail: error.message });
        }
        snapshot();
      },
      onPulse: snapshot, onRoute: route => report({ route }),
      onClose(detail) {
        clearTimeout(timer); link = null; mixer.reset(); invalidate();
        status = { phase: 'closed', detail }; onStatus(status);
      },
    });
    status = { phase: 'inviting', detail: 'Contacting the trusted signaling service.' }; onStatus(status);
  }
  function approve() {
    if (status.phase !== 'verify') throw new Error('Wait for a verified peer and compare the words first.');
    clearTimeout(timer); report({ phase: 'armed', detail: 'Pad armed. The host still owns playback.' }); snapshot();
  }
  return { invite, approve, reset, mix: mixer.mix,
    stop: reset, dispose: () => link?.close('Pad disarmed. Local playback is unchanged.') };
}
