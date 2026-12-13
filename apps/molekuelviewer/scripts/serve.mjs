// Minimaler statischer Server für Tests und lokale Vorführung (keine Abhängigkeiten).
// Aufruf: node scripts/serve.mjs <Verzeichnis> <Port> [Präfix]
// Mit Präfix (z. B. /schule/chemie/viewer/) wird das Verzeichnis unter diesem Unterpfad ausgeliefert –
// damit lässt sich das Hosting aus beliebigen Unterverzeichnissen prüfen.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.sdf': 'text/plain; charset=utf-8', '.cif': 'text/plain; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.xml': 'application/xml' };

export function createServer(rootDir, prefixPath = '/') {
  const root = path.resolve(rootDir);
  const prefix = prefixPath.replace(/\/?$/, '/');
  return http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    let p = decodeURIComponent(url.pathname);
    if (!p.startsWith(prefix)) { res.writeHead(404); res.end('außerhalb des Präfixes'); return; }
    p = p.slice(prefix.length) || 'index.html';
    if (p.endsWith('/')) p += 'index.html';
    const file = path.resolve(root, p);
    if (!file.startsWith(root + path.sep) && file !== root) { res.writeHead(403); res.end(); return; }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); res.end('nicht gefunden'); return; }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(data);
    });
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.argv[3] ?? 4175);
  const prefix = process.argv[4] ?? '/';
  createServer(process.argv[2] ?? 'dist/molekuelviewer', prefix).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}${prefix}`));
}
