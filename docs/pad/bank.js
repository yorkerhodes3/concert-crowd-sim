// SPDX-License-Identifier: MIT
import { compileScore } from '../crowd/score.js';
import { presets } from '../crowd/presets.js';

export async function compileBank(manifest, source) {
  compileScore(source);
  if (manifest?.version !== 1 || manifest.pads?.length !== 8 || !Array.isArray(manifest.pads)) {
    throw new RangeError('Expected a version 1 bank with eight pads.');
  }
  const ids = new Set();
  const pads = manifest.pads.map((p, lane) => {
    if (!p || typeof p.id !== 'string' || !/^[a-z][a-z0-9-]{0,31}$/.test(p.id) || ids.has(p.id) ||
        typeof p.name !== 'string' || !p.name.trim() || p.name.length > 40) throw new RangeError(`Invalid pad identity at slot ${lane}.`);
    ids.add(p.id);
    if ((p.source === undefined) === (p.cue === undefined) || (p.source !== undefined && !Number.isInteger(p.source))) {
      throw new RangeError(`Pad ${p.id} needs one cue or one source cue index.`);
    }
    const raw = p.cue ?? source.cues[p.source];
    if (!raw || raw.action !== p.action || ['call', 'release', 'settle'].includes(raw.action)) {
      throw new RangeError(`Pad ${p.id} does not match an independent score gesture.`);
    }
    if (p.settings !== undefined && (!p.settings || typeof p.settings !== 'object' || Array.isArray(p.settings) ||
        Object.keys(p.settings).some(k => !['section','row','rate','share','strength','options','phase','fadeIn','fadeOut'].includes(k)))) {
      throw new RangeError(`Invalid pad settings for ${p.id}.`);
    }
    const duration = raw.end - raw.start;
    const [cue] = compileScore({ version: 1, title: p.name, seed: source.seed, duration,
      tempo: [{ at: 0, bpm: 120 }], chapters: [{ at: 0, title: p.name }],
      cues: [{ ...raw, ...p.settings, start: 0, end: duration }] }).cues;
    // Score cue IDs occupy 0..511. Keep the pad's seeded participation independent.
    return { id: p.id, name: p.name, cue: { ...cue, id: 512 + lane } };
  });
  const bytes = new TextEncoder().encode(JSON.stringify([manifest, source, presets]));
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return { pads, digest: Array.from(hash, n => n.toString(16).padStart(2, '0')).join('') };
}

export async function loadBank(sourceScore) {
  async function read(path) {
    const r = await fetch(new URL(path, import.meta.url));
    if (!r.ok) throw new Error(`Local pad pack unavailable (${r.status}).`);
    return r.json();
  }
  const [bank, source] = await Promise.all([read('./bank.json'), sourceScore ?? read('../scores/herop.json')]);
  return compileBank(bank, source);
}
