# Testbericht Molekülbetrachter 0.1.0

Datum: 09.12.2026 · Branch `feature/molecular-viewer-0.1` · Umgebung: Linux, Node 22.23, Google Chrome for Testing 158 (Headless, WebGL 2 über SwiftShader), Playwright 1.65.2, Vitest 5.1.2

Status nach `docs/QUALITY.md`: **PASS** · **HOLD – failed** · **HOLD – incomplete** · **HOLD – unverified**

## Zusammenfassung

| Bereich | Ergebnis |
| --- | --- |
| Typprüfung (`tsc --noEmit`) | PASS |
| Unit-Tests | PASS – 93/93 |
| Browser-Tests Chromium Desktop | PASS – 39/39 (Touch-Test läuft nur im Touch-Projekt; Fototest nur auf Anforderung) |
| Browser-Tests Chromium iPad-Emulation (Touch) | PASS – 4/4 (Fototest nur auf Anforderung) |
| Reproduzierbarer Build | PASS – zwei aufeinanderfolgende Builds ergeben bitgleiche ZIPs (gleiche SHA-256) |
| Firefox, Edge, Safari macOS, Safari iPadOS | **HOLD – unverified** (Browser in der Umgebung nicht verfügbar) |
| Reales iPad, mebis-Import | **HOLD – unverified** |
| Fachliche Prüfung durch die Lehrkraft | **HOLD – unverified** |
| Myoglobin als Teststruktur | **HOLD – incomplete** (Datei nicht verfügbar) |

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
| PubChem-CIDs online abgeglichen | **HOLD – unverified** |
| Experimentelle Gasphasenwerte gegen CCCBDB abgeglichen | **HOLD – unverified** |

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
| Tastatur: Kürzel 1/2/3, W, Esc; Tab erreicht die Molekülauswahl, Enter öffnet | PASS |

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
| Alle 47 Katalogeinträge laden; Atomzahl Core = NGL | PASS |
| Echtes Ziehen einer Datei aus dem Finder/Explorer | HOLD – unverified |

### Auslieferung, Netzwerk, Datenschutz

| Prüfung | Status |
| --- | --- |
| Start aus Unterverzeichnis; alle Anfragen innerhalb des App-Ordners; keine externen Anfragen (auch beim Laden aller 47 Strukturen) | PASS |
| Im iframe | PASS |
| SCORM: Manifest-Dateiliste = Paketinhalt; `schemaversion 1.2`; SCO `index.html`; keine absoluten/externen Verweise | PASS |
| SCORM in LMS-Attrappe: nur `LMSInitialize` und beim Entfernen `LMSFinish`; keine Daten an das LMS | PASS |
| Web-ZIP enthält dieselben Dateien bitgleich; Web-ZIP läuft unter `file://` inkl. Oberflächen (Worker) | PASS |
| Ohne LMS keine SCORM-Aufrufe | PASS |
| Import in mebis | HOLD – unverified |

### Touch und Layout

| Prüfung | iPad-Emulation 1080 × 810 | Desktop 1440 × 900 |
| --- | --- | --- |
| Ziehen dreht, Spreizen zoomt, Antippen wählt Atom (echte Touch-Ereignisse über CDP) | PASS | – |
| Alle Schaltflächen sichtbar, im Bild, ≥ 36 px | PASS | PASS |
| Leisten verdecken < 25 % der Fläche | PASS (20,7 %) | PASS (11,8 %) |
| Werkzeuge und Katalog passen; geteilte Ansicht nutzbar | PASS | PASS |
| Echtes iPad mit Safari | HOLD – unverified | |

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

## Während der Entwicklung gefundene und behobene Fehler

1. **MMFF94-Geometrien kleiner anorganischer Moleküle falsch** (N≡N 146 pm, C=O in CO₂ 141 pm). Behoben: experimentelle Werte für acht Moleküle.
2. **Molfile-Kopf mit „2D“-Kennung** durch überschriebene Programmzeile. Behoben.
3. **Grundansicht der zweiten Ansicht vor dem Größenwechsel berechnet** (Zurücksetzen passte nicht). Behoben: Größe vor dem Einpassen übernehmen.
4. **Antippen wählte auf Touch-Geräten kein Atom** (NGL 2.5.0 meldet keinen Klick). Behoben: Tippen-Erkennung im Adapter; Treffer auf Bindungen wählen das nähere Atom.
5. **„Zurücksetzen“ setzte die Blickrichtung nicht zurück.** Behoben, mit Startausrichtung nach Hauptachsen.
6. **App startete nicht per Doppelklick (`file://`).** Behoben: klassisches Skript, Daten als Skripte.
7. **Layout:** Dock brach auf breiten Bildschirmen um; Etiketten wurden vom Dock bzw. von der Kopplungsleiste verdeckt; auf schmalen Bildschirmen fehlten Beschriftungen. Behoben.
