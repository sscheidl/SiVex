// Erzeugt aus dem frischen Build (dist/molekuelviewer) die Auslieferungsartefakte:
//   release/molekuelviewer-<version>-web.zip      – statische Web-App (Ordner molekuelviewer/ mit index.html)
//   release/molekuelviewer-<version>-scorm12.zip  – SCORM-1.2-Lernpaket für mebis/Moodle (imsmanifest.xml im Stamm)
//   release/embed/molecular-viewer-embed-<version>-web.zip und eigene Prüfsummen (--embed)
//   release/SHA256SUMS.txt                        – Prüfsummen
// Eigener ZIP-Schreiber (zlib) mit festen Zeitstempeln und sortierten Einträgen:
// wiederholte Builds aus demselben Quellstand ergeben bitgleiche Dateien.
// Nach apps/faellungslabor/scripts/package.mjs.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(app, 'package.json'), 'utf8'));
const meta = JSON.parse(fs.readFileSync(path.join(app, 'sivex.json'), 'utf8'));
const version = pkg.version;
if (meta.version !== version) throw new Error(`Version in sivex.json (${meta.version}) ≠ package.json (${version})`);
const embed = process.argv.includes('--embed');
const edition = embed ? 'molecular-viewer-embed' : 'molekuelviewer';
const dist = path.join(app, 'dist', edition);
const out = embed ? path.join(app, 'release', 'embed') : path.join(app, 'release');

if (!process.argv.includes('--no-build')) {
  const args = [path.join(app, 'node_modules', 'vite', 'bin', 'vite.js'), 'build', '--logLevel', 'warn'];
  if (embed) args.push('--mode', 'embed');
  execFileSync(process.execPath, args, { cwd: app, stdio: 'inherit' });
}

const walk = (d, base = d) => fs.readdirSync(d, { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name), base) : [path.relative(base, path.join(d, e.name)).split(path.sep).join('/')]))
  .sort();
const files = walk(dist);
const read = (f) => fs.readFileSync(path.join(dist, f));

// Prüfungen vor dem Packen: nur relative Verweise, keine externen Ressourcen im HTML/CSS
const html = read('index.html').toString('utf8');
if (/(src|href)="(https?:)?\/\//i.test(html) || /(src|href)="\//.test(html)) throw new Error('index.html enthält absolute oder externe Verweise');
for (const f of files.filter((x) => x.endsWith('.css'))) if (/url\((['"]?)(https?:)?\/\//i.test(read(f).toString('utf8'))) throw new Error(`${f} lädt externe Ressourcen`);

// ------------------------------------------------------------------ ZIP
const CRC_TABLE = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function crc32(buf) { let c = 0xffffffff; for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
const DOS_TIME = (12 << 11);                                   // 12:00:00
const DOS_DATE = ((2026 - 1980) << 9) | (12 << 5) | 13;         // 13.12.2026
function zip(entries) {
  const locals = [], centrals = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const deflated = zlib.deflateRawSync(data, { level: 9 });
    const useDeflate = deflated.length < data.length;
    const body = useDeflate ? deflated : data;
    const crc = crc32(data);
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6);
    lh.writeUInt16LE(useDeflate ? 8 : 0, 8); lh.writeUInt16LE(DOS_TIME, 10); lh.writeUInt16LE(DOS_DATE, 12);
    lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(body.length, 18); lh.writeUInt32LE(data.length, 22);
    lh.writeUInt16LE(nameBuf.length, 26); lh.writeUInt16LE(0, 28);
    locals.push(lh, nameBuf, body);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8);
    ch.writeUInt16LE(useDeflate ? 8 : 0, 10); ch.writeUInt16LE(DOS_TIME, 12); ch.writeUInt16LE(DOS_DATE, 14);
    ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(body.length, 20); ch.writeUInt32LE(data.length, 24);
    ch.writeUInt16LE(nameBuf.length, 28); ch.writeUInt32LE(offset, 42);
    centrals.push(ch, nameBuf);
    offset += 30 + nameBuf.length + body.length;
  }
  const central = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(central.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, central, end]);
}

// ------------------------------------------------------------------ SCORM-Manifest
const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const manifest = `<?xml version="1.0" encoding="UTF-8"?>
<manifest identifier="SIVEX-CHEMIE-MOLEKUELVIEWER-${xml(version)}" version="${xml(version)}"
  xmlns="http://www.imsproject.org/xsd/imscp_rootv1p1p2"
  xmlns:adlcp="http://www.adlnet.org/xsd/adlcp_rootv1p2"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xsi:schemaLocation="http://www.imsproject.org/xsd/imscp_rootv1p1p2 imscp_rootv1p1p2.xsd http://www.imsglobal.org/xsd/imsmd_rootv1p2p1 imsmd_rootv1p2p1.xsd http://www.adlnet.org/xsd/adlcp_rootv1p2 adlcp_rootv1p2.xsd">
  <metadata>
    <schema>ADL SCORM</schema>
    <schemaversion>1.2</schemaversion>
  </metadata>
  <organizations default="ORG-MOLEKUELVIEWER">
    <organization identifier="ORG-MOLEKUELVIEWER">
      <title>${xml(meta.title)}</title>
      <item identifier="ITEM-MOLEKUELVIEWER" identifierref="RES-MOLEKUELVIEWER" isvisible="true">
        <title>${xml(meta.title)}</title>
      </item>
    </organization>
  </organizations>
  <resources>
    <resource identifier="RES-MOLEKUELVIEWER" type="webcontent" adlcp:scormtype="sco" href="index.html">
${files.map((f) => `      <file href="${xml(f)}"/>`).join('\n')}
    </resource>
  </resources>
</manifest>
`;

// ------------------------------------------------------------------ Schreiben
fs.mkdirSync(out, { recursive: true });
const web = `${edition}-${version}-web.zip`;
const scorm = `${edition}-${version}-scorm12.zip`;
const names = embed ? [web] : [web, scorm];
for (const f of fs.readdirSync(out)) {
  if (f.startsWith(edition + '-') && !names.includes(f)) fs.rmSync(path.join(out, f));
}
fs.writeFileSync(path.join(out, web), zip(files.map((f) => ({ name: `${edition}/${f}`, data: read(f) }))));

let fileCount = String(files.length);
if (!embed) {
  // Vom Manifest referenzierte Schemata (IMS CP, IMS MD, ADL CP) liegen im Paketstamm.
  const schemaDir = path.join(app, 'scorm12-schemas');
  const schemas = fs.readdirSync(schemaDir).filter((f) => f.endsWith('.xsd')).sort();
  for (const ref of manifest.match(/\S+\.xsd/g) ?? []) if (!schemas.includes(ref)) throw new Error(`Manifest verweist auf fehlendes Schema ${ref}`);
  for (const f of schemas) if (files.includes(f)) throw new Error(`Namenskonflikt: ${f}`);
  fs.writeFileSync(path.join(out, scorm), zip([
    { name: 'imsmanifest.xml', data: Buffer.from(manifest, 'utf8') },
    ...schemas.map((f) => ({ name: f, data: fs.readFileSync(path.join(schemaDir, f)) })),
    ...files.map((f) => ({ name: f, data: read(f) })),
  ]));
  fileCount += ` + imsmanifest.xml + ${schemas.length} Schemata`;
}

const sums = names.map((n) => `${crypto.createHash('sha256').update(fs.readFileSync(path.join(out, n))).digest('hex')}  ${n}`).join('\n') + '\n';
fs.writeFileSync(path.join(out, 'SHA256SUMS.txt'), sums);
for (const n of names) {
  const relative = path.relative(app, path.join(out, n));
  const size = (fs.statSync(path.join(out, n)).size / 1048576).toFixed(2);
  console.log(`Artefakt: ${relative} (${size} MiB, ${n === scorm ? fileCount : files.length} Dateien)`);
}
process.stdout.write(sums);
