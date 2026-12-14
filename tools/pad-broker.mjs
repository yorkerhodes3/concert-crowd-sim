// SPDX-License-Identifier: MIT
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', lifetime = 120_000;
const ticket = () => randomBytes(24).toString('base64url');
const code = () => Array.from(randomBytes(8), b => alphabet[b % alphabet.length]).join('');
class RequestError extends Error {
  constructor(status, text) { super(text); this.status = status; }
}
function description(sdp) {
  if (typeof sdp !== 'string' || sdp.length > 32_768 || !/^v=0\r?$/m.test(sdp) ||
      !/^m=application /m.test(sdp) || /^m=(audio|video) /m.test(sdp)) throw new RequestError(400, 'Expected a data-only session description.');
  return sdp;
}

/** Mount behind trusted HTTPS for devices. The broker never receives performance messages. */
export function createPadBroker({ origins, now = Date.now }) {
  if (!origins?.length || origins.some(o => new URL(o).origin !== o)) throw new Error('Set exact allowed page origins.');
  const rooms = new Map(), attempts = new Map();
  function expire(time) {
    for (const [k, r] of rooms) if (r.deadline <= time) rooms.delete(k);
    for (const [k, a] of attempts) if (a.until <= time) attempts.delete(k);
  }
  function handle(path, input, address) {
    const time = now(); expire(time);
    if (path === '/invite' || path === '/claim') {
      const a = attempts.get(address) ?? { count: 0, until: time + 60_000 };
      if ((!attempts.has(address) && attempts.size >= 1024) || ++a.count > 30) throw new RequestError(429, 'Too many pairing attempts; wait a minute.');
      attempts.set(address, a);
    }
    if (path === '/invite') {
      const offer = description(input.offer);
      if (rooms.size >= 128) throw new RequestError(503, 'All invitations are in use. Try again shortly.');
      let key = code();
      while (rooms.has(key)) key = code();
      const host = ticket();
      rooms.set(key, { host, offer, guest: null, answer: null, deadline: time + lifetime });
      return { code: key, ticket: host, expiresIn: lifetime / 1000 };
    }
    const r = rooms.get(input.code);
    if (!r) throw new RequestError(404, 'Invitation unavailable. Ask the host for a fresh code.');
    if (path === '/claim' && !r.guest) {
      r.guest = ticket();
      return { ticket: r.guest, offer: r.offer };
    }
    if (path === '/answer' && r.guest && input.ticket === r.guest && !r.answer) {
      r.answer = description(input.answer);
      return { accepted: true };
    }
    if (input.ticket === r.host) {
      if (path === '/poll') {
        if (r.answer) rooms.delete(input.code);
        return { answer: r.answer };
      }
      if (path === '/cancel') { rooms.delete(input.code); return { cancelled: true }; }
    }
    throw new RequestError(403, 'Invitation unavailable for this request.');
  }
  const server = createServer({ requestTimeout: 10_000 }, async (req, res) => {
    res.setHeader('vary', 'Origin'); res.setHeader('cache-control', 'no-store');
    res.setHeader('content-type', 'application/json');
    try {
      if (!origins.includes(req.headers.origin)) throw new RequestError(403, 'Page origin not allowed.');
      res.setHeader('access-control-allow-origin', req.headers.origin);
      if (!['/invite','/claim','/answer','/poll','/cancel'].includes(req.url)) throw new RequestError(404, 'Unknown endpoint.');
      if (req.method === 'OPTIONS') {
        res.writeHead(204, { 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'Content-Type' }).end(); return;
      }
      if (req.method !== 'POST' || req.headers['content-type']?.split(';')[0] !== 'application/json') throw new RequestError(415, 'Use a JSON POST.');
      const chunks = []; let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 48 * 1024) throw new RequestError(413, 'Pairing request too large.');
        chunks.push(chunk);
      }
      let input;
      try { input = JSON.parse(Buffer.concat(chunks).toString()); } catch { throw new RequestError(400, 'Invalid JSON.'); }
      if (!input || typeof input !== 'object' || Array.isArray(input)) throw new RequestError(400, 'Expected a JSON object.');
      res.end(JSON.stringify(handle(req.url, input, req.socket.remoteAddress)));
    } catch (error) {
      if (!(error instanceof RequestError)) console.error('Pad broker request failed:', error.name);
      res.writeHead(error instanceof RequestError ? error.status : 500).end(JSON.stringify({ error: error instanceof RequestError ? error.message : 'Pairing request failed.' }));
    }
  });
  const cleanup = setInterval(() => expire(now()), 1000).unref();
  server.once('close', () => { clearInterval(cleanup); rooms.clear(); attempts.clear(); });
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const origins = (process.env.PAD_ORIGINS ?? 'http://127.0.0.1:4173,http://localhost:4173').split(',').map(o => o.trim());
  const server = createPadBroker({ origins });
  server.listen(Number(process.env.PAD_PORT ?? 4174), process.env.PAD_HOST ?? '127.0.0.1', () =>
    console.log(`Crowd Pad rendezvous listening on ${server.address().address}:${server.address().port}; ${origins.length} allowed page origins.`));
}
