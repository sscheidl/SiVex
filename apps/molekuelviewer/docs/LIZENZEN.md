# Lizenzen und Herkunft

| Bestandteil | Version | Lizenz | im Paket |
| --- | --- | --- | --- |
| SiVex-Molekülbetrachter (dieser Code) | 0.1.2 | MIT (SiVex-Repository, Text in `LIZENZEN.txt`) | ja |
| NGL Viewer | 2.5.0 | MIT | ja (gebündelt, unverändert) |
| three.js (über NGL) | 0.158.0 | MIT | ja |
| Mol* (molstar; Teile über NGL gebündelt, u. a. CIF-Leser) | 4.18.0 | MIT | ja (nur verwendete Teile) |
| chroma.js (über NGL) | 1.4.1 | BSD-3-Clause; enthaltene ColorBrewer-Farbtabellen: Apache-2.0-artige Lizenz (`LICENSE-colors`) | ja |
| signals (über NGL) | 1.0.0 | MIT | ja |
| sprintf-js (über NGL) | 1.1.3 | BSD-3-Clause | ja |
| tslib (in NGL gebündelt) | 2.9.1 | 0BSD | ja |
| Lucide (Symbole) | 1.89.0 | ISC | ja (nur verwendete Symbole) |
| Moleküldaten klein (SiVex, RDKit-berechnet) | – | CC0 1.0 | ja |
| PDB-Strukturen (wwPDB) | – | CC0 1.0 | ja |
| SCORM-1.2-Schemata (IMS CP 1.1.2, IMS MD 1.2.1, ADL CP 1.2) | – | Spezifikationsdateien von IMS GLC und ADL, unverändert (siehe `scorm12-schemas/HERKUNFT.md`) | nur SCORM-Paket |
| RDKit | 2026.09.3 | BSD-3-Clause | nein – nur Werkzeug zum Erzeugen der Koordinaten |
| Vite, TypeScript, Vitest, Playwright | siehe `package-lock.json` | MIT / Apache-2.0 | nein – nur Entwicklung |

Der Build erzeugt `LIZENZEN.txt` mit dem vollständigen SiVex-MIT-Text (aus `LICENSE` im Repository) und den vollständigen Lizenztexten aller gebündelten Bibliotheken samt Zusatzhinweisen wie `chroma-js/LICENSE-colors` (`vite.config.ts`, `licenseText`). Außerdem liegt `MOLEKUELDATEN.md` (Herkunft und Lizenz jeder Moleküldatei) im Paket. Beide Dateien liegen in Web-ZIP und SCORM-Paket; `LIZENZEN.txt` ist in der App unter „Werkzeuge → Strukturinfo“ verlinkt. BSD-3-Clause und MIT verlangen diese Mitlieferung bei Weitergabe.

## Hinweise zu Abhängigkeiten

- NGL 2.5.0 installiert als Abhängigkeit `molstar` (Teile davon sind im Bundle enthalten, Lizenz MIT, siehe oben) und darüber unter anderem `express` und `swagger-ui-dist`. Diese Server-Pakete gelangen **nicht** in das Paket (Suche im Bundle: keine Treffer für swagger oder scarf).
- `swagger-ui-dist` bringt `@scarf/scarf` mit, ein Paket, das bei `npm install` Nutzungsstatistiken senden kann. Gegenmaßnahmen:
  - `package.json` enthält `"scarfSettings": { "enabled": false }`.
  - Empfohlen wird `npm ci --ignore-scripts`; der Build braucht keine Installationsskripte.
- Zur Laufzeit gibt es keine Telemetrie. NGL enthält Datenbank-URLs (RCSB, PubChem) als Zeichenketten für seine `rcsb://`-Datenquellen. Der Viewer nutzt sie nicht, und die Content-Security-Policy (`connect-src 'self'`) würde solche Verbindungen blockieren.

## Embed Edition

Das Embed-Web-ZIP liefert die Lizenztexte des SiVex-Codes und der für NGL gebündelten Bibliotheken mit. Der eigene [Nachweis für 1A3N](../embed/MOLEKUELDATEN.md) dokumentiert Herkunft und CC0-Lizenz. Die Scarf-Deaktivierung und Installation mit `--ignore-scripts` gelten für beide Ausgaben.
