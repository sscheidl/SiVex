# Übergabe zur Prüfung (Codex) – Molekülbetrachter 0.1.2

Branch `fix/molekuelviewer-0.1.1` (auf `feature/molecular-viewer-0.1`) · Stand 13.12.2026

0.1.2 ergänzt Myoglobin, aktualisiert vier PDB-Dateien passt die Grundansicht in den freien Bereich ein, zeigt den GFP-Chromophor unter „Liganden“ und trägt die Testergebnisse der Lehrkraft nach (siehe [`CHANGELOG.md`](CHANGELOG.md)).

## Was sich seit der Review von 0.1.0 geändert hat

Die Codex-Review liegt unter [`docs/reviews/2026-12-09-codex-review-0.1.0.md`](docs/reviews/2026-12-09-codex-review-0.1.0.md). Der Abschnitt „Korrekturen nach der Codex-Review“ in [`docs/TESTBERICHT.md`](docs/TESTBERICHT.md) ordnet jedem Befund die Korrektur, den Regressionstest und den Status zu. Entscheidungen der Lehrkraft: biologische Einheit sperren (statt Instanzgeometrie), Projektion global, UI-Vorschlag umgesetzt.

Bitte besonders prüfen:

- `NglRenderer.load` (transaktional) und `sdf-writer.ts` (V3000 ab 1000 Atomen/Bindungen)
- `Pane.assemblyLocked` und die Sperre im Reiter „Drehen & Spiegeln“
- `App.setSplit`, `App.syncCamera` (Skalierung der Verschiebung), `NglRenderer.rebaseHome`
- Tastaturführung (`App.roving`) und Fokusrückgabe

## Schnellstart für die Prüfung

```bash
cd apps/molekuelviewer
npm ci --ignore-scripts
npm run build && npm test                       # Unit-Tests
npm run package -- --no-build                   # release/*.zip, SHA256SUMS.txt
CHROME_PATH=/pfad/zu/chrome npx playwright test # Browser-Tests (Chromium Desktop + iPad-Emulation)
PW_ALL_BROWSERS=1 npx playwright test           # zusätzlich Firefox/WebKit, falls installiert
node scripts/serve.mjs dist/molekuelviewer 4175 /unterordner/   # manuell: http://127.0.0.1:4175/unterordner/
```

Diagnosezugriff im Browser nur mit `?test=1` in der Adresse: `window.sivexViewer.app.debugState()`. Für Tests stehen `testHooks.panes[i].view` (NglRenderer) und `.component.structure` (NGL) bereit. Ohne `?test=1` gibt es kein globales Objekt; der Helfer `openApp` in `tests/e2e/helpers.ts` hängt den Parameter selbst an.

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

- Firefox, Edge und iPad hat die Lehrkraft von Hand geprüft (0.1.1, positiv). Automatisierte Tests in Firefox und WebKit sowie Safari unter macOS fehlen; die Projekte sind vorbereitet.
- mebis-Import.
- GPU-Leistungsmessung: Alle Bildraten stammen aus Software-WebGL (SwiftShader).
- Echtes Drag-and-drop aus dem Dateimanager; getestet ist ein synthetisches DragEvent.

**Daten:**

- PubChem-CIDs und CCCBDB-Werte hat die Codex-Review online abgeglichen; CO₂ und SO₂ sind in 0.1.1 korrigiert.
- **Butan liegt gauche statt anti vor** (berechnete Konformation).

**Technik:**

- NGL 2.5.0 meldet Antippen auf Touch-Geräten nicht als Klick. Der Adapter ergänzt eine Tipp-Erkennung über Pointer-Events.
- NGL erzeugt den WebGL-Renderer mit `preserveDrawingBuffer: true`, was auf manchen GPUs Leistung kostet. Das lässt sich nur durch eine Änderung an NGL beheben und ist laut Vorgabe nicht vorgesehen.
- NGL lässt einen `requestAnimationFrame`-Takt dauerhaft laufen; gerendert wird nur bei Bedarf.
- NGL entfernt beim Freigeben `keydown`/`keyup`-Handler mit der falschen Funktion (Fehler in NGL `key-behavior.ts`). Die Handler hängen an der entfernten Zeichenfläche und werden mit ihr freigegeben. Das ist ein theoretisches Risiko, kein beobachtetes Leck (Lecktest bestanden).
- Durchscheinende Oberflächen zeigen NGL-typische Sortierartefakte (feine Streifen an Überlappungen).
- Der Bildexport speichert in der geteilten Ansicht nur die aktive Ansicht.
- `file://`: läuft in Chrome; Firefox und Safari ungetestet. Risiko (ungetestet): Safari könnte Web-Worker aus `blob:` unter `file://` verweigern.
- Bildausschnitt: Die Grundansicht passt das Molekül zwischen Kopfleiste und Dock ein (`NglRenderer.setInsets`, `fitToFreeArea`, `updateShift`). Beim Drehen oder Vergrößern kann es wieder hinter die Leisten reichen. Auf dem Telefon lässt das Dock bei Proteinen kaum Platz; dort gilt ein Drittel der Bildhöhe als Mindestbereich, und das Dock überdeckt einen Teil.
- „Liganden“ zeigt auch Chromophore, die zur Kette gehören (Liste `CHAIN_CHROMOPHORES`, z. B. CRO im GFP). Andere veränderte Bausteine der Kette (z. B. modifizierte Basen der tRNA) nennt die Strukturinfo weiterhin als Liganden, gezeichnet werden sie dort nicht.
- Telefone: 320 × 568 px ist per Layouttest geprüft (alles sichtbar, Ziele ≥ 44 px); ein echtes Telefon nicht.
- Biologische Einheit: Auswahl, Messen, Drehen und Spiegeln sind gesperrt. Eine Instanzgeometrie (Operatoren auf transformierte Koordinaten anwenden) wäre der Ausbau für später.
- SCORM-Schemata: libxml2 meldet zu `ims_xml.xsd` die bekannte Warnung „xml namespace URI cannot be the default namespace“, validiert das Manifest aber. Ob mebis das Paket akzeptiert, ist offen.

**Abweichungen von SiVex-Konventionen (begründet):**

- Kein verschiebbarer Trenner Bühne/Bedienfeld (`docs/QUALITY.md`), weil es kein dauerhaftes Bedienfeld gibt (UI/UX-Vorgabe).
- Keine Lernstruktur aus Protokoll, Trainer und Heft; für 0.1 ausgeschlossen.
- TypeScript und Vite statt reiner Skripte, laut Auftrag. Gemeinsame Bausteine aus `shared/labkit` werden nicht genutzt; die Farben sind an Labkit angelehnt.

## Fragen an die Lehrkraft

Beantwortet am 13.12.2026: Kugel-Stab-Proportionen und Farbschema passen. Ein Vergleichsmodus „B = Spiegelbild von A“ ist vorerst nicht gewünscht.

Offen:

- Delokalisierte Darstellung (Kreis) als Voreinstellung – passt das zur Schreibweise im Unterricht? Die Lehrkraft testet das noch.
