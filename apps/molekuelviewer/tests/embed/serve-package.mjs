// Testet exakt den gepackten Build. Die Musterseite verwendet den README-Code unverändert.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createServer } from '../../scripts/serve.mjs';

const { version } = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const root = path.resolve('dist/embed-test');
const extract = path.join(root, 'media/sivex');
const folder = 'molecular-viewer-embed';
const archive = path.resolve('release/embed', `${folder}-${version}-web.zip`);
fs.rmSync(root, { force: true, recursive: true });
fs.mkdirSync(extract, { recursive: true });
execFileSync('unzip', ['-q', archive, '-d', extract]);
const unpacked = path.join(extract, folder);

const deployment = fs.readFileSync(path.join(unpacked, 'README.md'), 'utf8');
const snippet = deployment.match(/```html\n([\s\S]+?)\n```/)?.[1];
if (!snippet) throw new Error('Das Paket enthält kein Joomla-Snippet.');
fs.writeFileSync(path.join(root, 'fixture.html'), `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Joomla-Musterseite</title>
<style>body { margin: 0; scrollbar-width: none; } html { scrollbar-width: none; } footer { min-height: 160vh; }</style>
</head><body>${snippet}<footer>Ende der Musterseite</footer></body></html>`);
fs.cpSync(unpacked, path.join(root, 'schule/chemie/modelle/viewer'), { recursive: true });
createServer(root).listen(4178, '127.0.0.1');
