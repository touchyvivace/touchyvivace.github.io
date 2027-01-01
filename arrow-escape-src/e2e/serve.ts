// A tiny static server per test, so a test can go offline or publish a "new version".
import fs from 'node:fs'; import http from 'node:http'; import os from 'node:os'; import path from 'node:path';
import type { AddressInfo } from 'node:net';
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
export async function serve() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arrow-')); fs.cpSync(path.resolve('../arrow-escape'), dir, { recursive: true });
  const srv = http.createServer((q, r) => {
    const rel = decodeURIComponent(new URL(q.url!, 'http://x').pathname).replace(/^\/arrow-escape\//, '') || 'index.html', f = path.join(dir, rel);
    if (!f.startsWith(dir) || !fs.existsSync(f)) { r.writeHead(404).end(); return; }
    r.writeHead(200, { 'content-type': TYPES[path.extname(f)] ?? 'application/octet-stream' }).end(fs.readFileSync(f));
  });
  await new Promise<void>(ok => srv.listen(0, ok));
  return {
    url: `http://localhost:${(srv.address() as AddressInfo).port}/arrow-escape/`,
    /** Same game, new build: the page gets a marker and the worker a new revision of it. */
    release(tag: string) {
      const h = path.join(dir, 'index.html'), w = path.join(dir, 'sw.js');
      fs.writeFileSync(h, fs.readFileSync(h, 'utf8').replace(/<body[^>]*>/, `<body data-build="${tag}">`));
      const sw = fs.readFileSync(w, 'utf8'), next = sw.replace(/(url:"index\.html",revision:")[^"]*/, `$1${tag}`);
      if (next === sw) throw new Error('index.html is not in the precache list');
      fs.writeFileSync(w, next);
    },
    stop: () => { srv.closeAllConnections(); srv.close(); fs.rmSync(dir, { recursive: true, force: true }); },
  };
}
