import { createServer } from 'node:http';
import { readdir, readFile } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const site = fileURLToPath(new URL('../docs/', import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json' };

export async function servePages({ directory = site, prefix = '/concert-crowd-sim/', port = 0 } = {}) {
  const files = new Map();
  async function index(dir, url) {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('.')) continue;
      const path = join(dir, entry.name), route = url + encodeURIComponent(entry.name);
      if (entry.isDirectory()) await index(path, route + '/');
      if (entry.isFile()) {
        files.set(route, path);
        if (entry.name === 'index.html') files.set(url, path);
      }
    }
  }
  await index(directory, prefix);
  const server = createServer(async (req, res) => {
    const route = req.url.split('?')[0];
    if (route === '/' || route === prefix.slice(0, -1)) { res.writeHead(302, { location: prefix }).end(); return; }
    const path = files.get(route);
    if (!path) { res.writeHead(404).end('Not found'); return; }
    try {
      const body = await readFile(path);
      res.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' }).end(body);
    } catch (error) {
      console.error(`Cannot serve ${route}:`, error);
      res.writeHead(500).end('Failed to read the site file');
    }
  });
  await new Promise((ok, fail) => { server.once('error', fail); server.listen(port, '127.0.0.1', ok); });
  return { server, url: `http://127.0.0.1:${server.address().port}${prefix}` };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { url } = await servePages({ port: Number(process.env.PORT ?? 4173) });
  console.log(`Concert Crowd Sim: ${url}`);
}
