# Teststrategie

## Ebenen

| Ebene | Werkzeug | Ort | Umfang |
| --- | --- | --- | --- |
| Unit | Vitest (Node) | `tests/unit/` | Core: Elementdaten, alle 40 Katalogmoleküle (Summenformel, Valenzen, Bindungslängen, Geometrie), Aromaten, Kekulisierung, Formate, Fehlerfälle, Transformationen (Determinante, Rechte-Hand-Regel, Isometrie, Rückgängig, Händigkeit, L↔D-Deckung), Makro-Zusammenfassung; Modellüberblendung (Stetigkeit); Katalog-Prüfsummen und Herkunftsdoku |
| Integration und Browser | Playwright | `tests/e2e/` | gebaute App aus Unterverzeichnis `/schule/chemie/molekuele/`; Interaktionen über die Oberfläche; Zustand wird direkt in NGL nachgeprüft (Koordinaten, Darstellungen, Bindungsordnungen, Kamera) |
| Paket | Playwright + Node | `tests/e2e/package.spec.ts` | SCORM-Manifest gegen Dateiliste, mitgelieferte XSD-Schemata, XSD-Validierung mit `xmllint` (falls installiert), relative Verweise, Web-ZIP = SCORM-Inhalt; entpacktes Paket in LMS-Attrappe (iframe mit `window.API`); entpacktes Web-ZIP unter `file://` |
| Leistung | Playwright | `tests/e2e/performance.spec.ts` | Messwerte (Bildrate, Regler-CPU-Zeit, Oberflächenberechnung, Heap) als Anmerkungen |
| Manuell | Lehrkraft | – | iPad (Safari), mebis-Import, fachliche Durchsicht, Unterrichtstest |

## Projekte

- `chromium-desktop`: 1440 × 900, alle Tests.
- `chromium-ipad`: 1080 × 810, Pixeldichte 2, Touch; Touch- und Layouttests. Gesten über das Chrome DevTools Protocol (echte Touch-Ereignisse).
- `firefox`, `webkit`, `webkit-ipad`: vorbereitet, laufen mit `PW_ALL_BROWSERS=1`, sofern die Playwright-Browser installiert sind (`npx playwright install`).

WebGL läuft in der Testumgebung über SwiftShader (Software). Bildraten sind dort nicht auf echte Geräte übertragbar.

## Teststrukturen (Vorgabe)

| Struktur | geprüft |
| --- | --- |
| Wasser | Winkel 104,5°, Länge 95,8 pm; Messung in der App (Abstand, Winkel) |
| CO₂ | linear, zwei Doppelbindungen, in NGL als Ordnung 2 |
| Ethen | eine Doppelbindung, planar, in NGL Ordnung 2 |
| Ethin | eine Dreifachbindung, linear, in NGL Ordnung 3 |
| Benzol | ein aromatischer Ring, gleich lange Bindungen, Kreis/Grenzformel umschaltbar, Geometrie unverändert |
| Milchsäure | Spiegelung kehrt Händigkeit um; L gespiegelt ≙ D |
| Glucose | α/β (C1 axial/äquatorial über CIP), Sesselform; Geometrie bei Überblendung bitgleich |
| Myoglobin | eine Kette, Häm mit O₂ als Liganden (43 + 2 Atome, dazu 2 Sulfat) |
| Hämoglobin | Protein, 4 Ketten, Häm als Liganden (172 + 2 Atome), Schnellwahl, Farben, Oberfläche, Split mit zwei Proteinen, Lecktests |

## Ausführen

```bash
cd apps/molekuelviewer
npm ci --ignore-scripts                  # Abhängigkeiten exakt nach Lockfile
npm run build                            # Typprüfung + Build
npm test                                 # Unit-Tests
npm run package -- --no-build            # Web- und SCORM-ZIP
CHROME_PATH=/pfad/zu/chrome npm run test:e2e   # Browser-Tests (sonst Playwright-Chromium)
SHOT_DIR=docs/screenshots npx playwright test layout-shots   # Bildschirmfotos
```

`npm run test:all` führt alles nacheinander aus.
