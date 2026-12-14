// SPDX-License-Identifier: MIT
import { brokerURL, defaultBroker } from './peer.js';
import { createPadReceiver } from './receiver.js';

export async function openPadDesk({ clock, invalidate, sourceScore }) {
  const el = id => document.getElementById(id);
  const broker = el('pad-broker'), join = el('pad-link'), words = el('pad-words'), state = el('pad-status');
  if (!broker.value) broker.value = defaultBroker();
  let endpoint;
  function onStatus({ phase, detail, code, words: phrase, route, state: ack }) {
    const connected = !['closed', 'idle'].includes(phase);
    el('pad-invite').disabled = broker.disabled = connected;
    el('pad-close').hidden = !connected; el('pad-arm').hidden = phase !== 'verify'; el('pad-stop').hidden = el('hud-pad-stop').hidden = phase !== 'armed';
    el('pad-code').textContent = code ?? ''; join.hidden = !code;
    if (code) {
      const url = new URL('../pad.html', import.meta.url);
      url.hash = new URLSearchParams({ code, broker: endpoint });
      join.href = url.href;
    } else join.removeAttribute('href');
    words.textContent = phrase ? `Compare: ${phrase}` : '';
    const text = `${detail}${route ? ` Route: ${route}.` : ''}`;
    if (state.textContent !== text) state.textContent = text;
    el('pad-lanes').textContent = ack ? ack.lanes.map(l => `${l.clip}: ${l.status} ${Math.round(l.gain * 100)}%`).join(' / ') || 'No remote lanes playing.' : '';
  }
  const pad = await createPadReceiver({ clock, invalidate, sourceScore, onStatus });
  el('pad-arm').onclick = () => pad.approve(); el('pad-stop').onclick = el('hud-pad-stop').onclick = () => pad.stop(); el('pad-close').onclick = () => pad.dispose();
  return { ...pad, invite() {
    endpoint = brokerURL(broker.value);
    pad.invite(endpoint);
  } };
}
