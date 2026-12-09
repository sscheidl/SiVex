# Lizenzen und Herkunft

| Bestandteil | Version | Lizenz | im Paket |
| --- | --- | --- | --- |
| SiVex-Molekülbetrachter (dieser Code) | 0.1.0 | MIT (SiVex-Repository) | ja |
| NGL Viewer | 2.5.0 | MIT | ja (gebündelt, unverändert) |
| three.js (über NGL) | 0.158.0 | MIT | ja |
| Mol* (molstar; Teile über NGL gebündelt, u. a. CIF-Leser) | 4.18.0 | MIT | ja (nur verwendete Teile) |
| chroma.js (über NGL) | 1.4.1 | BSD-3-Clause | ja |
| signals (über NGL) | 1.0.0 | MIT | ja |
| sprintf-js (über NGL) | 1.1.3 | BSD-3-Clause | ja |
| tslib (in NGL gebündelt) | 2.9.1 | 0BSD | ja |
| Lucide (Symbole) | 1.89.0 | ISC | ja (nur verwendete Symbole) |
| Moleküldaten klein (SiVex, RDKit-berechnet) | – | CC0 1.0 | ja |
| PDB-Strukturen (wwPDB) | – | CC0 1.0 | ja |
| RDKit | 2026.09.3 | BSD-3-Clause | nein – nur Werkzeug zum Erzeugen der Koordinaten |
| Vite, TypeScript, Vitest, Playwright | siehe `package-lock.json` | MIT / Apache-2.0 | nein – nur Entwicklung |

Der Build erzeugt `LIZENZEN.txt` mit den vollständigen Lizenztexten aller gebündelten Bibliotheken (`vite.config.ts`, `licenseText`). Die Datei liegt in Web-ZIP und SCORM-Paket und ist in der App unter „Werkzeuge → Info“ verlinkt. BSD-3-Clause verlangt diese Mitlieferung bei Weitergabe als Binärdatei.

## Hinweise zu Abhängigkeiten

- NGL 2.5.0 installiert als Abhängigkeit `molstar` (Teile davon sind im Bundle enthalten, Lizenz MIT, siehe oben) und darüber unter anderem `express` und `swagger-ui-dist`. Diese Server-Pakete gelangen **nicht** in das Paket (Suche im Bundle: keine Treffer für swagger oder scarf).
- `swagger-ui-dist` bringt `@scarf/scarf` mit, ein Paket, das bei `npm install` Nutzungsstatistiken senden kann. Gegenmaßnahmen:
  - `package.json` enthält `"scarfSettings": { "enabled": false }`.
  - Empfohlen wird `npm ci --ignore-scripts`; der Build braucht keine Installationsskripte.
- Zur Laufzeit gibt es keine Telemetrie. NGL enthält Datenbank-URLs (RCSB, PubChem) als Zeichenketten für seine `rcsb://`-Datenquellen. Der Viewer nutzt sie nicht, und die Content-Security-Policy (`connect-src 'self'`) würde solche Verbindungen blockieren.
