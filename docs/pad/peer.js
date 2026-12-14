// SPDX-License-Identifier: MIT
const words = 'ash bay bell birch blue brass brook clay cloud coral drum dune fern flint fog gold harp hill jade lake leaf mint moon moss oak pearl pine reed rose sail salt star'.split(' ');
const loopback = host => ['localhost', '127.0.0.1', '[::1]'].includes(host);
export const defaultBroker = () => loopback(location.hostname) ? `http://${location.hostname}:4174/` : '';
export function brokerURL(value) {
  let url;
  try { url = new URL(value); } catch { throw new Error('Enter the trusted signaling service URL.'); }
  if ((url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback(url.hostname))) ||
      url.username || url.password || url.search || url.hash) throw new Error('Use trusted HTTPS (or loopback HTTP) without credentials, query or fragment.');
  if (!url.pathname.endsWith('/')) url.pathname += '/';
  return url.href;
}

async function phrase(offer, answer) {
  const fps = [offer, answer].map(s => {
    const fp = /^a=fingerprint:sha-256 ((?:[0-9a-f]{2}:){31}[0-9a-f]{2})\r?$/im.exec(s);
    if (!fp) throw new Error('The peer did not supply a SHA-256 certificate fingerprint.');
    return fp[1].toLowerCase();
  });
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(fps.join('|')));
  return Array.from(new Uint8Array(bytes).slice(0, 6), b => words[b & 31]).join(' ');
}
async function routeOf(pc) {
  const stats = await pc.getStats();
  const reports = [...stats.values()];
  const pair = stats.get(reports.find(r => r.type === 'transport')?.selectedCandidatePairId) ??
    reports.find(r => r.type === 'candidate-pair' && r.nominated && r.state === 'succeeded');
  if (!pair) return 'route not reported';
  const types = [pair.localCandidateId, pair.remoteCandidateId].map(id => stats.get(id)?.candidateType);
  return types.includes('relay') ? 'relayed' : types.every(Boolean) ? 'direct' : 'route not reported';
}
function gather(pc, signal) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((resolve, reject) => {
    const finish = error => {
      clearTimeout(timer); signal.removeEventListener('abort', aborted); pc.removeEventListener('icegatheringstatechange', changed);
      if (error) reject(error); else resolve();
    };
    const changed = () => { if (pc.iceGatheringState === 'complete') finish(); };
    const aborted = () => finish(new Error('Pairing cancelled.'));
    const timer = setTimeout(() => finish(new Error('ICE gathering timed out. Check the configured network route.')), 12_000);
    pc.addEventListener('icegatheringstatechange', changed); signal.addEventListener('abort', aborted, { once: true });
    if (signal.aborted) aborted();
  });
}

/** Only signaling uses HTTP. All performance traffic uses one ordered, reliable data channel. */
export function pairPeer({ broker, code, iceServers = [], onInvite, onOpen, onMessage, onPulse, onRoute, onClose }) {
  if (!globalThis.isSecureContext || !globalThis.RTCPeerConnection) throw new Error('WebRTC needs a secure browser context: HTTPS or localhost.');
  const endpoint = brokerURL(broker), host = code === undefined;
  if (!host && !/^[A-HJ-NP-Z2-9]{8}$/.test(code)) throw new Error('Enter the eight-character invitation code.');
  const pc = new RTCPeerConnection({ iceServers }), controller = new AbortController();
  let channel, verify, room, opened = false, closed = false, lastSeen, heartbeat, timeout, burst = 0, windowStart = 0;
  function deadline(ms, reason) { clearTimeout(timeout); timeout = setTimeout(() => close(reason), ms); }
  async function rpc(path, body, signal = controller.signal) {
    const response = await fetch(new URL(path, endpoint), { method: 'POST', credentials: 'omit', redirect: 'error',
      referrerPolicy: 'no-referrer', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal });
    const result = await response.json();
    if (!response.ok) throw new Error(typeof result.error === 'string' ? result.error : `Signaling error ${response.status}.`);
    return result;
  }
  function close(reason = 'Connection closed. Pair again with a fresh code.') {
    if (closed) return;
    closed = true; clearTimeout(timeout); clearInterval(heartbeat); controller.abort();
    channel?.close(); pc.close();
    if (host && room) {
      // Best effort: offline cancellation still expires at the broker after 120 seconds.
      void rpc('cancel', room, AbortSignal.timeout(2500)).catch(() => console.warn('Invitation cancellation not confirmed; the code expires automatically.'));
    }
    onClose(reason);
  }
  function send(packet) {
    if (closed || channel?.readyState !== 'open') throw new Error('The pad channel is not open.');
    const raw = JSON.stringify(packet);
    if (new TextEncoder().encode(raw).length > (host ? 8192 : 1024) || channel.bufferedAmount > 32768) {
      throw new Error('Pad channel message or send buffer too large.');
    }
    channel.send(raw);
  }
  function bind(dc) {
    if (channel || dc.label !== 'crowd-pad/1' || !dc.ordered || dc.maxRetransmits !== null || dc.maxPacketLifeTime !== null) {
      close('Unsupported pad channel.'); return;
    }
    channel = dc;
    dc.onclose = () => close(); dc.onerror = () => close('Pad channel failed. Check connectivity and pair again.');
    dc.onmessage = ({ data }) => {
      try {
        const cap = host ? 1024 : 8192;
        if (!opened || typeof data !== 'string' || data.length > cap || new TextEncoder().encode(data).length > cap) throw new Error('Invalid pad packet size or state.');
        lastSeen = performance.now();
        if (lastSeen - windowStart >= 1000) { burst = 0; windowStart = lastSeen; }
        if (++burst > 48) throw new Error('Too many pad messages. Start a fresh pairing.');
        const packet = JSON.parse(data);
        if (packet?.wire !== 1 || typeof packet.type !== 'string') throw new Error('Incompatible pad wire version.');
        if (!(packet.type === 'ping' && Object.keys(packet).length === 2)) onMessage(packet);
      } catch (error) { close(error.message); }
    };
    function open() {
      if (closed || opened) return;
      if (!verify) { close('Cannot verify peer certificates.'); return; }
      opened = true; clearTimeout(timeout); lastSeen = performance.now();
      heartbeat = setInterval(() => {
        if (performance.now() - lastSeen > 8000) { close('Peer heartbeat lost. Pair again.'); return; }
        try { if (!onPulse?.()) send({ wire: 1, type: 'ping' }); } catch (error) { close(error.message); }
      }, 500);
      void routeOf(pc).then(route => { if (!closed) onRoute?.(route); },
        () => { if (!closed) onRoute?.('route not reported'); });
      try { onOpen(verify); } catch (error) { close(`Pad handshake failed: ${error.message}`); }
    }
    dc.onopen = open;
    if (dc.readyState === 'open') open();
  }
  pc.onconnectionstatechange = () => {
    if (['failed','disconnected','closed'].includes(pc.connectionState)) close('Peer disconnected. Check LAN isolation or the configured TURN route, then re-pair.');
  };
  async function localDescription(type) {
    await pc.setLocalDescription(type === 'offer' ? await pc.createOffer() : await pc.createAnswer());
    await gather(pc, controller.signal);
    return pc.localDescription.sdp;
  }
  async function start() {
    deadline(20_000, 'Signaling timed out. Check the broker URL, allowed origin and network.');
    if (host) {
      bind(pc.createDataChannel('crowd-pad/1', { ordered: true }));
      const offer = await localDescription('offer'), invite = await rpc('invite', { offer });
      if (closed) return;
      room = { code: invite.code, ticket: invite.ticket };
      deadline(120_000, 'Invitation expired. Create a fresh code.'); onInvite(invite.code);
      while (!closed) {
        await new Promise(resolve => setTimeout(resolve, 400));
        if (closed) return;
        const { answer } = await rpc('poll', room);
        if (!answer) continue;
        room = null;
        verify = await phrase(offer, answer);
        if (closed) return;
        deadline(20_000, 'No peer route. Check LAN isolation or configure TURN.');
        await pc.setRemoteDescription({ type: 'answer', sdp: answer }); return;
      }
    } else {
      pc.ondatachannel = e => bind(e.channel);
      const { ticket, offer } = await rpc('claim', { code });
      await pc.setRemoteDescription({ type: 'offer', sdp: offer });
      const answer = await localDescription('answer');
      verify = await phrase(offer, answer);
      await rpc('answer', { code, ticket, answer });
    }
  }
  void start().catch(error => { if (!closed) close(`Pairing failed: ${error.message} Check the trusted broker and network.`); });
  return { send, close };
}
