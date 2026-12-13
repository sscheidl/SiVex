# Testbericht Molekülbetrachter 0.1.2

Datum: 13.12.2026 · Umgebung: Windows 11, Node 24.22.1, installiertes Microsoft Edge (Headless, WebGL 2 über SwiftShader), Playwright 1.65.2, Vitest 5.1.2. Die Messwerte unter „Leistung“ und die Einzelergebnisse ohne Datumsangabe stammen aus dem Lauf zu 0.1.1 (09.12.2026, Linux, Chrome for Testing 158); die zugehörigen Tests liefen für 0.1.2 erneut.

Status nach `docs/QUALITY.md`: **PASS** · **HOLD – failed** · **HOLD – incomplete** · **HOLD – unverified**

## Zusammenfassung

| Bereich | Ergebnis |
| --- | --- |
| Typprüfung (`tsc --noEmit`) | PASS |
| Unit-Tests | PASS – 106/106 |
| Browser-Tests (Edge, Desktop und iPad-Emulation) | PASS – 66 bestanden, 4 übersprungen (Fototests, Touch-Test im Desktop-Projekt, `xmllint` unter Windows nicht vorhanden) |
| SCORM-Manifest gegen die XSD-Schemata | PASS – mit libxml2 über Python/lxml geprüft |
| Reproduzierbarer Build | PASS – zwei Builds auf demselben Rechner ergeben bitgleiche ZIPs (`release/SHA256SUMS.txt`) |
| Firefox, Edge, reales iPad | PASS – Handprüfung durch die Lehrkraft (Rückmeldung 13.12.2026, Stand 0.1.1). Die geänderte Grundansicht in 0.1.2 ist auf dem realen iPad noch nicht geprüft |
| Safari macOS | **HOLD – unverified** |
| mebis-Import | **HOLD – unverified** |
| Fachliche Prüfung durch die Lehrkraft | **HOLD – incomplete**: Kugel-Stab-Proportionen und Farbschema bestätigt; Kreis als Voreinstellung für Aromaten wird noch erprobt |
| Myoglobin als Teststruktur | PASS (1A6M, seit 0.1.2) |

Status der App: `prototype`.

## Einzelergebnisse

### Wissenschaftliche Korrektheit (Unit)

| Prüfung | Status |
| --- | --- |
| vdW-Radien H 1,10, C 1,70, N 1,55, O 1,52, S 1,80, P 1,80, Cl 1,75 Å | PASS |
| 40 Katalogmoleküle: Summenformel, H einbindig, C vierbindig | PASS |
| Bindungslängen nach Bindungstyp im typischen Bereich (alle Moleküle) | PASS |
| Wasser 104,48°, CO₂ und Ethin linear, Ethen planar | PASS |
| Benzol: 1 Ring, 3 Doppelbindungen in der Grenzformel, Längenunterschied < 0,005 Å | PASS |
| Aromaten in Phenol und ASS erkannt; nicht in Cyclohexan, Coffein | PASS |
| MOL2 „ar“ und SDF-Typ 4 werden kekulisiert | PASS |
| Formalladungen bleiben erhalten (HNO₃) | PASS |
| Drehmatrizen det = +1, 4 × 90° = Identität; Spiegelmatrizen det = −1, zweimal = Identität | PASS |
| Drehung z +90°: x → y (Rechte-Hand-Regel); XY-Spiegelung kehrt nur z um | PASS |
| Transformationen erhalten alle Abstände und den Schwerpunkt; Original unverändert und eingefroren | PASS |
| Rückgängig stellt Koordinaten exakt wieder her | PASS |
| L-Milchsäure gespiegelt (an jeder Ebene) deckt sich mit D-Milchsäure (RMSD < 0,35 Å), ungespiegelt nicht (> 0,5 Å) | PASS |
| Modellüberblendung stetig und monoton; Stabmodell verbirgt alle Kugeln; t = 2 → Faktor 1,00 | PASS |
| Katalog: Prüfsummen = Lockfile; CIP-Sollwerte = Erzeugung; mmCIF-Prüfsummen dokumentiert | PASS |
| Hauptachsen der Startansicht orthonormal, rechtshändig; Benzol: dritte Achse = Ringnormale | PASS |
| PubChem-CIDs online abgeglichen | PASS (Codex-Review, alle 40 über InChIKey) |
| Experimentelle Gasphasenwerte gegen CCCBDB abgeglichen | PASS (Codex-Review; CO₂, SO₂ in 0.1.1 korrigiert) |
| SDF-Schreiber: 999 Atome V2000, 1000 und 2000 Atome sowie > 999 Bindungen V3000, verlustfrei; Ladungen in V3000 | PASS |
| V3000-Leser: COUNTS-Abweichung, fehlendes END CTAB, fehlende Koordinate, doppelte Atomnummer werden abgewiesen | PASS |
| PDB mit leerem Koordinatenfeld, mmCIF mit „?“: Fehler „ungültige Koordinaten“ | PASS |

### Bedienelemente (Browser, Zustand in NGL nachgeprüft)

| Prüfung | Status |
| --- | --- |
| Modellregler: Stab/Kugel-Stab/Kalotte setzen Radien; NGL-Koordinaten vor/nach 5 Reglerstellungen identisch; Kalotte nutzt Core-Radien (C 1,7, O 1,52, H 1,1) | PASS |
| Mehrfachbindungen kommen in NGL an (Ethin 3, Ethen 2, CO₂ 2+2) | PASS |
| Aromaten: Kreis ↔ Grenzformel (0 ↔ 3 Doppelbindungen), Geometrie unverändert | PASS |
| H-Atome: 9 ↔ 3 dargestellte Atome (Ethanol), auch per Taste H | PASS |
| Drehen, Anhalten, Zurücksetzen (Blickrichtung, Mitte, Zoom), Zentrieren auf ausgewähltes Atom | PASS |
| Bildexport: PNG-Signatur, doppelte Breite | PASS |
| Hell/Dunkel (3D-Hintergrund folgt), Präsentationsmodus, Hilfe | PASS |
| Protein: Schnellwahl (5 Vorlagen), Farben (Sekundärstruktur, Kette, Regenbogen), Liganden (Häm: 4 × 43 + 2 × 1 Atome) | PASS |
| Ebenen: hinzufügen (alle Arten), Deckkraft, Farbe, ausblenden, entfernen; letzte nicht löschbar | PASS |
| Strukturdrehung x/y/z: NGL zeigt exakt die Core-Koordinaten; Kamera unverändert | PASS |
| Spiegelung XY/XZ/YZ kehrt Händigkeit in NGL um; zweimal = Drehung; Statusanzeige | PASS |
| Protein-Spiegelung (Crambin) | PASS |
| Achsen, Projektion, Standardansichten (Quaternionen), Qualität, Info | PASS |
| Atomauswahl: Abstand 96 pm (0,958 Å), Winkel 104,5° bei Wasser | PASS |
| Tastatur: Kürzel 1/2/3, W, Esc; Tab erreicht die Molekülauswahl, Enter öffnet; Fokus kehrt zurück | PASS |

### Geteilte Ansicht und Ressourcen

| Prüfung | Status | Messwert |
| --- | --- | --- |
| Zweiter Renderer erst bei Aktivierung, Freigabe beim Schließen (Canvas, WebGL-Kontexte) | PASS | |
| 25 × Split an/aus mit Hämoglobin: keine Kontextlecks, Heap-Zuwachs < 40 MB, keine Fehler | PASS | Heap 16,5 → 19,5 MB; 27 Kontexte erzeugt, 1 aktiv |
| Unabhängige Moleküle, Regler, Spiegelung je Ansicht; aktive Ansicht markiert; Darstellungskopplung | PASS | |
| Kamerakopplung Drehung/Zoom; Verschiebung nur bei Wahl; Zielansicht löst 0 eigene Ereignisse aus | PASS | |
| Zurücksetzen je Ansicht | PASS | |
| 30 Ladevorgänge (Klein- und Makromoleküle): ≤ 2 Komponenten, 1 Kontext | PASS | Heap 6,5 → 13,2 MB |
| Kontextverlust (WEBGL_lose_context): Hinweis, Wiederaufbau mit gespiegelter Struktur | PASS | |

### Import

| Prüfung | Status |
| --- | --- |
| SDF, MOL, MOL2 (aromatisch), XYZ, PDB, mmCIF, mmCIF.gz über den Dateidialog; Atomzahlen in NGL | PASS |
| Leere Datei, Binärdatei, unbekanntes Format, abgeschnittene SDF, fehlerhafte Koordinate (mit Zeilennummer), PDB ohne Atome, defektes gzip, zu viele Atome: verständliche Meldung, bisheriges Molekül bleibt | PASS |
| Drag-and-drop in die Ansicht unter dem Zeiger | PASS (synthetisches DragEvent) |
| Schnelles Mehrfachladen: zuletzt gewähltes gewinnt | PASS |
| Alle 48 Katalogeinträge laden; Atomzahl Core = NGL | PASS |
| Myoglobin: eine Kette, Häm (43 Atome), O₂ und zwei Sulfat-Ionen als Liganden | PASS |
| Ersetzte PDB-Dateien (1BNA, 1CRN, 1EMA, 1UBQ): Koordinaten Atom für Atom wie bisher; GFP-Chromophor bleibt Teil der Kette | PASS |
| GFP: „Liganden“ zeigt den Chromophor (22 Atome) und blendet ihn aus | PASS |
| Echtes Ziehen einer Datei aus dem Finder/Explorer | HOLD – unverified |

### Auslieferung, Netzwerk, Datenschutz

| Prüfung | Status |
| --- | --- |
| Start aus Unterverzeichnis; alle Anfragen innerhalb des App-Ordners; keine externen Anfragen (auch beim Laden aller 48 Strukturen) | PASS |
| Im iframe | PASS |
| SCORM: Manifest-Dateiliste = Paketinhalt; `schemaversion 1.2`; SCO `index.html`; keine absoluten/externen Verweise | PASS |
| SCORM: referenzierte XSD-Schemata im Paket; Manifest besteht `xmllint`-Prüfung | PASS (libxml2 2.x; Warnung zu `ims_xml.xsd`, siehe `scorm12-schemas/HERKUNFT.md`) |
| Ohne `?test=1` kein globaler Testzugriff | PASS |
| SCORM in LMS-Attrappe: nur `LMSInitialize` und beim Entfernen `LMSFinish`; keine Daten an das LMS | PASS |
| Web-ZIP enthält dieselben Dateien bitgleich; Web-ZIP läuft unter `file://` inkl. Oberflächen (Worker) | PASS |
| Ohne LMS keine SCORM-Aufrufe | PASS |
| Import in mebis | HOLD – unverified |

### Touch und Layout

| Prüfung | iPad-Emulation 1080 × 810 | Desktop 1440 × 900 |
| --- | --- | --- |
| Ziehen dreht, Spreizen zoomt, Antippen wählt Atom (echte Touch-Ereignisse über CDP) | PASS | – |
| Alle Schaltflächen in Dock, Kopfleiste (auch im Vergleichsmodus) und Werkzeugbereich sichtbar, im Bild, ≥ 44 px | PASS | PASS |
| Telefon 320 × 568: alles sichtbar, ≥ 44 px, freie Höhe für das Molekül > 30 % | PASS | PASS |
| Pfeiltasten in Auswahlgruppen und Reitern; Fokusrückgabe nach Werkzeugbereich und Katalog | PASS | PASS |
| Einstiegshinweis erscheint einmal, schließbar, bleibt danach aus | PASS | PASS |
| Grundansicht liegt vollständig zwischen Kopfleiste und Dock (Myoglobin, Hämoglobin, tRNA, Ölsäure; 1080 × 810, 810 × 1080, 1440 × 900; geteilte Ansicht, orthografisch, nach „Zentrieren“); selbst gewählter Ausschnitt bleibt; Bildexport mittig | – | PASS |
| Leisten verdecken < 25 % der Fläche | PASS (20,7 %) | PASS (11,8 %) |
| Werkzeuge und Katalog passen; geteilte Ansicht nutzbar | PASS | PASS |
| Echtes iPad mit Safari (Handprüfung Lehrkraft, 0.1.1) | PASS | |

### Leistung (Software-WebGL – nicht auf Geräte übertragbar)

| Szenario | Messwert |
| --- | --- |
| Coffein drehen | 47 Bilder/s |
| Modellregler Coffein (CPU je Änderung) | Median 0,2 ms, max. 2 ms |
| Modellregler Hämoglobin, alle 4779 Atome (CPU) | Median 2,0 ms, max. 14 ms |
| Hämoglobin laden bis Darstellung | ≈ 1 s |
| Hämoglobin Bänder + Liganden drehen | 8 Bilder/s |
| Hämoglobin Oberfläche berechnen (Worker) | 3,5 s |
| Hämoglobin Bänder + Oberfläche + Liganden drehen | 3 Bilder/s |
| Split Hämoglobin + Lysozym, gekoppelt drehend | 6 Bilder/s |
| Heap einzeln / geteilt | 16,5 / 20,2 MB |

Bewertung: Die CPU-Arbeit der Oberfläche ist gering. Die Bildrate begrenzt hier das Software-Rendering. Auf einem iPad 8 mit GPU sind deutlich höhere Werte zu erwarten, aber **nicht gemessen**. Durchscheinende Oberflächen sind das teuerste Szenario.

## Korrekturen nach der Codex-Review von 0.1.0

Bericht: [`reviews/2026-12-09-codex-review-0.1.0.md`](reviews/2026-12-09-codex-review-0.1.0.md). Entscheidungen der Lehrkraft: biologische Einheit sperren, Projektion global, UI-Vorschlag umsetzen.

| Befund (Review) | Korrektur | Regressionstest | Status |
| --- | --- | --- | --- |
| K1 · > 999 Atome leeren die Ansicht | V3000-Schreiber; transaktionales Laden im Adapter (altes Molekül bleibt bis das neue gültig ist) | Unit „Große Moleküle“; e2e „große kleine Moleküle (999, 1000, 2000 Atome)“ | PASS |
| K2 · leeres PDB-Koordinatenfeld | Leer/`?`/`.` → ungültig; Adapter prüft NGL-Koordinaten zusätzlich | Unit „PDB mit leerem Koordinatenfeld“, „mmCIF mit ?“; e2e Fehlerdateien | PASS |
| W1 · biologische Einheit: Messen/Bewegen an Kopien | gesperrt mit Erklärung; Umschalten nimmt Bewegungen zurück (Hinweis) | e2e „biologische Einheit … gesperrt“ (Codex-Testfall: zwei Atome, BIOMT +8 Å) | PASS |
| W2 · Formalladungen nicht sichtbar | Auswahlkarte: hochgestellt und „Formalladung −1“ | e2e „Auswahlkarte nennt die Formalladung“ | PASS |
| W3 · Kugeln großer Atome ragen aus dem Stab | Faktor 0,045 statt 0,08 | Unit Modellüberblendung; e2e Modellregler | PASS |
| W3 · Spiegelbeschriftung missverständlich | „durch die Molekülmitte“, Hinweis auf Dateiachsen | – (Text) | PASS |
| W3 · V3000-Leser zu nachsichtig | COUNTS, Blockenden, Nummern, Koordinaten, Ladungen, Bindungstypen | Unit „V3000-Leser prüft die Struktur“; e2e Fehlerdatei | PASS |
| F1 · Auto-Drehung lief nach Laden weiter; Auswahl/Drehen gingen beim Wiederaufbau verloren; Auswahl versteckter H | Drehung endet beim Laden; Wiederaufbau stellt Auswahl und Drehung her; H-Auswahl wird beim Ausblenden entfernt | bestehende Kontextverlust- und H-Tests | PASS |
| F2 · Vergleich: B übernahm A's Kamera absolut; S doppelt; Verschiebung nicht skaliert; Zentrieren änderte Grundansicht; Liganden-Schalter invertierte je Ansicht | relative Übernahme, Abbruchschutz, Skalierung mit Grundansicht, `rebaseHome`, gemeinsamer Zielzustand | e2e „Vergleichen startet B …“, „S schnell zweimal“, „gekoppelte Verschiebung …“, „Zentrieren …“, „Liganden-Schalter …“ | PASS |
| F2 · Projektion je Ansicht oder global? | bewusst global, im Werkzeugbereich als „Für beide Ansichten“ beschriftet | – | PASS |
| F3/UI · Bezeichnungen, Ziele < 44 px, Tastatur, Fokus, 320 px, Bearbeitungsziel | siehe CHANGELOG 0.1.1 | Touch/Layout-Tests (siehe oben) | PASS |
| SCORM · XSDs fehlen | vier Schemata im Paket, Herkunft dokumentiert | Pakettest mit `xmllint` | PASS (mebis offen) |
| SCORM · Abmelden bei bfcache | `pagehide` mit `persisted` meldet nicht ab | – (in Chrome nicht automatisiert prüfbar) | HOLD – unverified |
| Lizenzen · SiVex-MIT-Text, ColorBrewer | vollständige Texte in `LIZENZEN.txt`; `MOLEKUELDATEN.md` im Paket | Pakettest (Datei vorhanden) | PASS |
| Node-Bereich | `^20.19.0 \|\| >=22.12.0` | – | PASS |
| Testzugriff global | nur mit `?test=1` | e2e „ohne ?test=1 …“ | PASS |
| App.dispose ließ Listener hängen | Listener werden registriert und entfernt | Lecktests (25× Vergleichen) | PASS |
| Myoglobin fehlt | 1A6M von files.rcsb.org ergänzt (0.1.2) | Unit „Makromoleküle“; e2e „Myoglobin: eine Kette …“ | PASS |

## Während der Entwicklung gefundene und behobene Fehler

1. **MMFF94-Geometrien kleiner anorganischer Moleküle falsch** (N≡N 146 pm, C=O in CO₂ 141 pm). Behoben: experimentelle Werte für acht Moleküle.
2. **Molfile-Kopf mit „2D“-Kennung** durch überschriebene Programmzeile. Behoben.
3. **Grundansicht der zweiten Ansicht vor dem Größenwechsel berechnet** (Zurücksetzen passte nicht). Behoben: Größe vor dem Einpassen übernehmen.
4. **Antippen wählte auf Touch-Geräten kein Atom** (NGL 2.5.0 meldet keinen Klick). Behoben: Tippen-Erkennung im Adapter; Treffer auf Bindungen wählen das nähere Atom.
5. **„Zurücksetzen“ setzte die Blickrichtung nicht zurück.** Behoben, mit Startausrichtung nach Hauptachsen.
6. **App startete nicht per Doppelklick (`file://`).** Behoben: klassisches Skript, Daten als Skripte.
7. **Layout:** Dock brach auf breiten Bildschirmen um; Etiketten wurden vom Dock bzw. von der Kopplungsleiste verdeckt; auf schmalen Bildschirmen fehlten Beschriftungen. Behoben.
