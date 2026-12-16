import { defineConfig, type Plugin } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import pkg from './package.json' with { type: 'json' };

const APP_DIR = import.meta.dirname;

/** Verpackt eine Moleküldatei als klassisches Skript, das sich auch unter file:// laden lässt (kein fetch nötig). */
export function wrapMolecule(fileName: string, text: string): string {
  return `/* SiVex Molecular Viewer – Moleküldaten ${fileName}; Herkunft: MOLEKUELDATEN.md */\n`
    + `(window.__SIVEX_MOLECULE__||function(){})(${JSON.stringify(fileName)},${JSON.stringify(text)});\n`;
}

/**
 * Auslieferung als statische Dateien, die überall laufen: Webserver (auch in Unterverzeichnissen),
 * iframe, SCORM-Paket und lokal per Doppelklick (file://).
 * - Ein klassisches Skript (IIFE, defer) statt eines ES-Moduls: Browser blockieren Module unter file://.
 * - Moleküldaten als Datenskripte molecules/<datei>.js (zusätzlich die Originaldateien zum Nachvollziehen).
 */
/** Lizenztexte aller in app.js gebündelten Bibliotheken (Weitergabe als Binärdatei verlangt den Text). */
const BUNDLED = ['ngl', 'three', 'molstar', 'chroma-js', 'signals', 'sprintf-js', 'tslib', 'lucide'];
function licenseText(embed: boolean): string {
  const parts = [
    'Molekülbetrachter (SiVex Molecular Viewer) – Lizenzen',
    '',
    embed ? 'Moleküldaten: Hämoglobin (PDB 1A3N) aus der'
      : 'Moleküldaten: kleine Moleküle CC0 1.0 (SiVex, berechnet); Proteine und Nukleinsäuren aus der',
    'Protein Data Bank (wwPDB), CC0 1.0. Einzelnachweise: Datei MOLEKUELDATEN.md in diesem Paket.',
    '',
    '='.repeat(72), `SiVex Molekülbetrachter ${pkg.version} – MIT`, '='.repeat(72),
    fs.readFileSync(path.resolve(import.meta.dirname, '../../LICENSE'), 'utf8').replace(/\r\n/g, '\n').trim(),
    '',
    'Gebündelte Bibliotheken:',
  ];
  for (const name of BUNDLED.filter((name) => !embed || name !== 'lucide')) {
    const dir = path.resolve(import.meta.dirname, 'node_modules', name);
    const pj = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
    const lic = pj.license ?? pj.licenses?.map((l: { type: string }) => l.type).join(', ') ?? (name === 'chroma-js' ? 'BSD-3-Clause (Text unten)' : 'siehe Text');
    const file = fs.readdirSync(dir).sort().find((f) => /^licen[cs]e(\.(md|txt))?$/i.test(f));
    parts.push('', '='.repeat(72), `${name} ${pj.version} – ${lic}`, '='.repeat(72));
    const author = typeof pj.author === 'string' ? pj.author : pj.author?.name;
    parts.push(file ? fs.readFileSync(path.join(dir, file), 'utf8').trim()
      : `${lic}-Lizenz, Copyright (c) ${author ?? 'die Autoren'} (Angabe laut package.json; das Paket enthält keine eigene Lizenzdatei).\n`
        + 'Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.');
    // Zusatzhinweise einzelner Pakete (z. B. ColorBrewer-Farbtabellen in chroma-js)
    for (const extra of fs.readdirSync(dir).filter((f) => /^licen[cs]e-/i.test(f)).sort()) {
      parts.push('', `--- ${name}/${extra} ---`, fs.readFileSync(path.join(dir, extra), 'utf8').trim());
    }
  }
  return parts.join('\n') + '\n';
}

function sivexStatic(embed: boolean): Plugin {
  const sources = path.join(APP_DIR, embed ? 'embed' : 'docs');
  const molecules = path.resolve(APP_DIR, embed ? 'embed/public/molecules' : 'public/molecules');
  return {
    name: 'sivex-static',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const m = /\/molecules\/([\w.-]+)\.js$/.exec(req.url ?? '');
        if (!m) return next();
        const file = path.join(molecules, m[1]);
        if (!fs.existsSync(file)) return next();
        res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
        res.end(wrapMolecule(m[1], fs.readFileSync(file, 'utf8')));
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'LIZENZEN.txt', source: licenseText(embed) });
      // Herkunft und Lizenz jeder Moleküldatei als mitgelieferte Dokumentation
      this.emitFile({ type: 'asset', fileName: 'MOLEKUELDATEN.md', source: fs.readFileSync(path.join(sources, 'MOLEKUELDATEN.md'), 'utf8') });
      if (embed) {
        this.emitFile({ type: 'asset', fileName: 'README.md', source: fs.readFileSync(path.join(sources, 'README.md'), 'utf8') });
      }
      for (const f of fs.readdirSync(molecules).sort()) {
        this.emitFile({ type: 'asset', fileName: `molecules/${f}.js`, source: wrapMolecule(f, fs.readFileSync(path.join(molecules, f), 'utf8')) });
      }
    },
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        if (!ctx.bundle) return html; // Entwicklungsserver: Module bleiben
        return html
          .replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/, '<script defer src="$1"></script>')
          .replace(/<link rel="stylesheet" crossorigin href=/g, '<link rel="stylesheet" href=');
      },
    },
  };
}

export default defineConfig(({ mode }) => {
  const embed = mode === 'embed';
  return {
    root: embed ? path.join(APP_DIR, 'embed') : APP_DIR,
    base: './',
    define: { __APP_VERSION__: JSON.stringify(pkg.version) },
    plugins: [sivexStatic(embed)],
    build: {
      outDir: path.join(APP_DIR, 'dist', embed ? 'molecular-viewer-embed' : 'molekuelviewer'),
      emptyOutDir: true,
      target: ['es2020', 'safari15'],
      assetsDir: 'assets',
      sourcemap: false,
      modulePreload: false,
      cssCodeSplit: false,
      chunkSizeWarningLimit: 1600,
      rollupOptions: {
        output: {
          format: 'iife',
          entryFileNames: 'assets/app.js',
          assetFileNames: 'assets/[name][extname]',
        },
      },
    },
    server: {
      host: '127.0.0.1',
      port: embed ? 5177 : 5175,
      strictPort: true,
      ...(embed ? { fs: { allow: [APP_DIR] } } : {}),
    },
    preview: { host: '127.0.0.1', port: embed ? 4177 : 4175, strictPort: true },
  };
});
