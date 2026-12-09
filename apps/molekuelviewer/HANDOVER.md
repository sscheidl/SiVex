# Übergabe zur Prüfung (Codex) – Molekülbetrachter 0.1.0

Branch `feature/molecular-viewer-0.1` · Basis `main` fa74368 · Stand 09.12.2026

## Schnellstart für die Prüfung

```bash
cd apps/molekuelviewer
npm ci --ignore-scripts
npm run build && npm test                       # 93 Unit-Tests
npm run package -- --no-build                   # release/*.zip, SHA256SUMS.txt
CHROME_PATH=/pfad/zu/chrome npx playwright test # 43 Browser-Tests (Chromium Desktop + iPad-Emulation)
PW_ALL_BROWSERS=1 npx playwright test           # zusätzlich Firefox/WebKit, falls installiert
node scripts/serve.mjs dist/molekuelviewer 4175 /unterordner/   # manuell: http://127.0.0.1:4175/unterordner/
```

Diagnosezugriff im Browser: `window.sivexViewer.app.debugState()`. Für Tests stehen `testHooks.panes[i].view` (NglRenderer) und `.component.structure` (NGL) bereit.

## Wo prüfen

| Prüfschwerpunkt | Einstieg |
| --- | --- |
| Architektur, Modularität | `docs/ARCHITECTURE.md`; NGL-Importe nur in `src/renderer/ngl/` (`grep -r "from 'ngl'" src`) |
| Wissenschaftliche Korrektheit | `docs/SCIENTIFIC_STANDARDS.md`, `tests/unit/core.test.ts`, `tools/generate_small_molecules.py` |
| Modellüberblendung, Atomradien | `src/renderer/blend.ts`, `NglRenderer.setModelBlend`, `core/elements.ts` |
| Rotationen, Spiegelungen | `src/core/transform.ts`; Unit-Test L→D-Milchsäure; e2e „Spiegelung ist eine echte Koordinatenspiegelung“ |
| Split-Ansicht, Kopplung | `App.setSplit`, `App.syncCamera`, `NglRenderer.applyCamera` |
| Performance, Speicher, WebGL-Freigabe | `NglRenderer.dispose`, `tests/e2e/performance.spec.ts`, Lecktests in `viewer.spec.ts` |
| Importfehler | `src/core/import.ts`, `formats/*`, `tests/e2e/import.spec.ts` |
| Touch, Browser | `tests/e2e/touch-layout.spec.ts`; Tippen-Erkennung in `NglRenderer` (`onPointerDown/Up`) |
| Datenschutz, Netzwerk | CSP in `index.html`; Netzwerktests; `docs/LIZENZEN.md` (Scarf-Hinweis) |
| SCORM | `scripts/package.mjs`, `src/scorm/scorm.ts`, `tests/e2e/package.spec.ts` |
| Hosting, Reproduzierbarkeit | `vite.config.ts` (IIFE, Datenskripte, LIZENZEN.txt); zweimal `npm run package` → gleiche Prüfsummen |
| Lizenzen, Moleküldaten | `docs/MOLEKUELDATEN.md`, `docs/LIZENZEN.md`, `tools/small-molecules.lock.json` |

## Bekannte Einschränkungen (ehrlich)

**Nicht durchgeführt (Infrastruktur):**

- Firefox, Edge, Safari macOS und Safari iPadOS: nur Chrome war verfügbar (Download der Playwright-Browser gesperrt). Die WebKit-Projekte sind vorbereitet.
- Reales iPad (Safari, Touch, GPU-Leistung) und mebis-Import.
- GPU-Leistungsmessung: Alle Bildraten stammen aus Software-WebGL (SwiftShader).
- Echtes Drag-and-drop aus dem Dateimanager; getestet ist ein synthetisches DragEvent.

**Daten:**

- **Myoglobin fehlt** (Vorgabe nennt es als Teststruktur). Es war keine unveränderte Datei erreichbar; RCSB und PubChem waren gesperrt. Nachtrag:
  1. `1A6M.cif` (oder `1MBN.cif`) von files.rcsb.org nach `public/molecules/1a6m.cif` legen.
  2. Eintrag in `src/library/catalog.ts` (`macroEntries`) ergänzen.
  3. SHA-256 in `docs/MOLEKUELDATEN.md` eintragen.
  4. In `library.test.ts` die Kennung zur Liste hinzufügen.
- **PubChem-CIDs und experimentelle Gasphasenwerte (CCCBDB) sind nicht online abgeglichen.** Die Identität ist über Summenformel und CIP-Prüfung abgesichert.
- **Drei PDB-Dateien liegen in älterer Revisionsform vor** (1UBQ, 1CRN, 1EMA). Alle sieben vor 1.0 durch aktuelle RCSB-Downloads ersetzen.
- **Butan liegt gauche statt anti vor** (berechnete Konformation).

**Technik:**

- NGL 2.5.0 meldet Antippen auf Touch-Geräten nicht als Klick. Der Adapter ergänzt eine Tipp-Erkennung über Pointer-Events. Am realen iPad prüfen.
- NGL erzeugt den WebGL-Renderer mit `preserveDrawingBuffer: true`, was auf manchen GPUs Leistung kostet. Das lässt sich nur durch eine Änderung an NGL beheben und ist laut Vorgabe nicht vorgesehen.
- NGL lässt einen `requestAnimationFrame`-Takt dauerhaft laufen; gerendert wird nur bei Bedarf.
- NGL entfernt beim Freigeben `keydown`/`keyup`-Handler mit der falschen Funktion (Fehler in NGL `key-behavior.ts`). Die Handler hängen an der entfernten Zeichenfläche und werden mit ihr freigegeben. Das ist ein theoretisches Risiko, kein beobachtetes Leck (Lecktest bestanden).
- Durchscheinende Oberflächen zeigen NGL-typische Sortierartefakte (feine Streifen an Überlappungen).
- Der Bildexport speichert in der geteilten Ansicht nur die aktive Ansicht.
- `file://`: läuft in Chrome; Firefox und Safari ungetestet. Risiko (ungetestet): Safari könnte Web-Worker aus `blob:` unter `file://` verweigern.
- Schmale Telefone (< 640 px) sind gestaltet, aber nicht systematisch geprüft.

**Abweichungen von SiVex-Konventionen (begründet):**

- Kein verschiebbarer Trenner Bühne/Bedienfeld (`docs/QUALITY.md`), weil es kein dauerhaftes Bedienfeld gibt (UI/UX-Vorgabe).
- Keine Lernstruktur aus Protokoll, Trainer und Heft; für 0.1 ausgeschlossen.
- TypeScript und Vite statt reiner Skripte, laut Auftrag. Gemeinsame Bausteine aus `shared/labkit` werden nicht genutzt; die Farben sind an Labkit angelehnt.

## Offene Fragen an die Lehrkraft

1. Soll die Spiegelung in der geteilten Ansicht einen eigenen Vergleichsmodus erhalten, z. B. „B = Spiegelbild von A“ auf einen Knopfdruck?
2. Delokalisierte Darstellung (Kreis) als Voreinstellung – passt das zur Schreibweise im Unterricht?
3. Kugel-Stab-Proportionen (0,28 × vdW-Radius) und Farbschema (Jmol/CPK) – passend?
