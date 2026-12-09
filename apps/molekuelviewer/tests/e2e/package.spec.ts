import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
import zlib from 'node:zlib';
import type { Server } from 'node:http';
import { createServer } from '../../scripts/serve.mjs';

const APP = path.resolve(HERE, '../..');
const pkg = JSON.parse(fs.readFileSync(path.join(APP, 'package.json'), 'utf8'));
const RELEASE = path.join(APP, 'release');
const SCORM = path.join(RELEASE, `molekuelviewer-${pkg.version}-scorm12.zip`);
const WEB = path.join(RELEASE, `molekuelviewer-${pkg.version}-web.zip`);

/** Liest ein ZIP über das zentrale Verzeichnis (Speichern/Deflate). */
function readZip(file: string): Map<string, Buffer> {
  const buf = fs.readFileSync(file);
  const end = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const count = buf.readUInt16LE(end + 10);
  let off = buf.readUInt32LE(end + 16);
  const out = new Map<string, Buffer>();
  for (let i = 0; i < count; i++) {
    expect(buf.readUInt32LE(off)).toBe(0x02014b50);
    const method = buf.readUInt16LE(off + 10), csize = buf.readUInt32LE(off + 20), nlen = buf.readUInt16LE(off + 28);
    const elen = buf.readUInt16LE(off + 30), clen = buf.readUInt16LE(off + 32), local = buf.readUInt32LE(off + 42);
    const name = buf.subarray(off + 46, off + 46 + nlen).toString('utf8');
    const lnlen = buf.readUInt16LE(local + 26), lelen = buf.readUInt16LE(local + 28);
    const data = buf.subarray(local + 30 + lnlen + lelen, local + 30 + lnlen + lelen + csize);
    out.set(name, method === 8 ? zlib.inflateRawSync(data) : Buffer.from(data));
    off += 46 + nlen + elen + clen;
  }
  return out;
}

function extract(entries: Map<string, Buffer>, dir: string, strip = '') {
  for (const [name, data] of entries) {
    const rel = strip ? name.replace(strip, '') : name;
    const target = path.join(dir, rel);
    expect(target.startsWith(dir + path.sep)).toBe(true); // kein Zip-Slip
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, data);
  }
}

test.describe('SCORM-1.2-Paket und Web-ZIP', () => {
  test.skip(!fs.existsSync(SCORM), 'Pakete fehlen – vorher „npm run package“ ausführen');

  test('Manifest vollständig und gültig aufgebaut; nur relative Verweise; Web-ZIP gleich', () => {
    const z = readZip(SCORM);
    const manifest = z.get('imsmanifest.xml')!.toString('utf8');
    expect(manifest).toContain('<schemaversion>1.2</schemaversion>');
    expect(manifest).toMatch(/adlcp:scormtype="sco" href="index\.html"/);
    expect(manifest).toMatch(/<organizations default="ORG-MOLEKUELVIEWER">/);
    const listed = [...manifest.matchAll(/<file href="([^"]+)"\/>/g)].map((m) => m[1]).sort();
    const present = [...z.keys()].filter((n) => n !== 'imsmanifest.xml').sort();
    expect(listed).toEqual(present);
    expect(present).toContain('index.html');
    expect(present).toContain('LIZENZEN.txt'); // Lizenztexte gebündelter Bibliotheken (BSD verlangt Mitlieferung)
    expect(present.every((n) => !n.startsWith('/') && !n.includes('..'))).toBe(true);
    // Jede Katalogdatei liegt als Original und als Datenskript bei
    const cat = JSON.parse(fs.readFileSync(path.join(APP, 'src/library/small-molecules.json'), 'utf8')) as Array<{ id: string }>;
    for (const { id } of cat) { expect(present).toContain(`molecules/${id}.sdf`); expect(present).toContain(`molecules/${id}.sdf.js`); }
    for (const pdb of ['4hhb', '1aki', '1ubq', '1crn', '1ema', '1bna', '1ehz']) expect(present).toContain(`molecules/${pdb}.cif.js`);
    // Keine externen Ressourcen in HTML und CSS; Skript ohne Modul (file://-fähig)
    const html = z.get('index.html')!.toString('utf8');
    expect(html).not.toMatch(/(src|href)="(https?:)?\/\//);
    expect(html).toMatch(/<script defer src="\.\/assets\/app\.js"><\/script>/);
    for (const [n, d] of z) if (n.endsWith('.css')) expect(d.toString('utf8')).not.toMatch(/url\(["']?(https?:)?\/\//);
    // Web-ZIP enthält dieselben Dateien im Ordner molekuelviewer/
    const w = readZip(WEB);
    expect([...w.keys()].map((n) => n.replace(/^molekuelviewer\//, '')).sort()).toEqual(present);
    for (const n of present) expect(w.get('molekuelviewer/' + n)!.equals(z.get(n)!), n).toBe(true);
    // Prüfsummen
    const sums = fs.readFileSync(path.join(RELEASE, 'SHA256SUMS.txt'), 'utf8');
    expect(sums).toContain(path.basename(SCORM));
  });

  test('entpacktes Paket läuft in einer LMS-Attrappe: LMSInitialize/LMSFinish, keine Daten an das LMS, keine externen Zugriffe', async ({ page }) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sivex-scorm-'));
    extract(readZip(SCORM), dir);
    const server: Server = createServer(dir, '/lms/paket/');
    await new Promise<void>((r) => server.listen(4177, '127.0.0.1', () => r()));
    try {
      const requests: string[] = [];
      page.on('request', (r) => requests.push(r.url()));
      await page.route('http://127.0.0.1:4177/lms/kurs.html', (r) => r.fulfill({
        contentType: 'text/html',
        body: `<!doctype html><title>LMS</title><script>
          window.calls = [];
          window.API = new Proxy({}, { get: (_t, k) => (...a) => { window.calls.push(String(k)); return k === 'LMSInitialize' || k === 'LMSFinish' ? 'true' : ''; } });
        </script><iframe id="f" src="/lms/paket/index.html?molekuel=coffein" style="width:1100px;height:760px"></iframe>`,
      }));
      await page.goto('http://127.0.0.1:4177/lms/kurs.html');
      const frame = page.frameLocator('#f');
      await expect(frame.locator('.mol-chip')).toContainText('Coffein', { timeout: 30000 });
      expect(await page.evaluate(() => (window as any).calls)).toEqual(['LMSInitialize']);
      await page.evaluate(() => document.getElementById('f')!.remove());
      await expect.poll(() => page.evaluate(() => (window as any).calls)).toEqual(['LMSInitialize', 'LMSFinish']);
      expect(requests.filter((u) => !u.startsWith('http://127.0.0.1:4177/') && !u.startsWith('blob:') && !u.startsWith('data:'))).toEqual([]);
    } finally {
      server.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test('entpacktes Web-ZIP läuft ohne Server (file://), einschließlich Katalog und Oberflächen', async ({ page }) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sivex-web-'));
    extract(readZip(WEB), dir);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    try {
      await page.goto('file://' + path.join(dir, 'molekuelviewer/index.html') + '?molekuel=ubiquitin');
      await page.waitForFunction(() => (window as any).sivexViewer?.app.debugState().panes[0].stats?.atoms === 660, null, { timeout: 30000 });
      await page.click('[data-key=preset-surface]');
      await page.waitForTimeout(3000);
      expect(errors).toEqual([]);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test('ohne LMS (Standalone) wird kein SCORM-Aufruf versucht', async ({ page }) => {
    await page.goto('/schule/chemie/molekuele/');
    await page.waitForFunction(() => (window as any).sivexViewer?.scorm);
    expect(await page.evaluate(() => (window as any).sivexViewer.scorm)).toEqual({ available: false, initialized: false, finished: false });
  });
});
