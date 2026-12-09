# Molekülbetrachter (SiVex Molecular Viewer) 0.1.1 – Anforderungen und Umsetzung

Grundlage: Entwicklungsauftrag „SiVex Molecular Viewer V0.1“ und Ergänzung „UI/UX-Anforderungen“ (09.12.2026).
Status je Anforderung: **umgesetzt** (mit Nachweis), **teilweise** (Einschränkung genannt), **offen** (nicht umgesetzt).
Prüfstatus nach `docs/QUALITY.md`: PASS / HOLD – failed / HOLD – incomplete / HOLD – unverified, siehe `TESTBERICHT.md`.

## Zweck

Universeller 3D-Molekülbetrachter für Gymnasien (ab Mittelstufe), offline im Browser, als Web-Version und SCORM-1.2-Paket für mebis. Technische Grundlage späterer SiVex-Molekül-Apps. NGL 2.5.0 dient ausschließlich als Rendering-Engine; die Oberfläche ist eigenständig.

## 1. Projektvorbereitung

| Anforderung | Status | Umsetzung / Nachweis |
| --- | --- | --- |
| Repository, README, Konventionen prüfen | umgesetzt | Aufbau nach `apps/<slug>/` mit `sivex.json`, `release/`, Prüfsummen, Testbericht; Paketierung nach `faellungslabor/scripts/package.mjs`; SCORM-Adapter nach `shared/labkit/js/scorm.js` |
| AGENTS.md prüfen | – | Im Repository gibt es keine AGENTS.md (Stand `main` fa74368). Die Konventionen stehen in `docs/ARCHITECTURE.md` und `docs/QUALITY.md` (Wurzel). |
| Eigener Branch | umgesetzt | `feature/molecular-viewer-0.1` |
| Keine bestehenden Simulationen verändern | umgesetzt | Änderungen nur in `apps/molekuelviewer/`, dazu je ein Eintrag in `README.md` und `docs/ARCHITECTURE.md` (Wurzel) |
| Doku zu Architektur, Anforderungen, wissenschaftlichen Standards, Tests | umgesetzt | `docs/ARCHITECTURE.md`, diese Datei, `docs/SCIENTIFIC_STANDARDS.md`, `docs/TEST_PLAN.md`, `docs/TESTBERICHT.md` |
| NGL als erste Engine, Version fixiert, Lockfile | umgesetzt | `ngl@2.5.0` exakt, `package-lock.json`; alle Abhängigkeiten mit fester Version (`--save-exact`) |
| NGL nicht verändern | umgesetzt | NGL wird unverändert aus `node_modules` gebündelt; Anpassungen (Touch-Auswahl, Kontextfreigabe, Pixeldichte) liegen im Adapter |

## 2. Technische Architektur

TypeScript, Vite, HTML5, CSS. Laufzeitabhängigkeiten sind nur `ngl` und `lucide` (Symbole), es gibt kein UI-Framework. Die Trennung der Schichten beschreibt `ARCHITECTURE.md`.

| Schicht | Ort | Wiederverwendbar ohne Oberfläche |
| --- | --- | --- |
| Molecular Core | `src/core/` | ja – reines TypeScript ohne DOM und NGL; läuft in Node (Unit-Tests) |
| Renderer-Schnittstelle | `src/renderer/types.ts`, `blend.ts` | ja |
| NGL-Adapter | `src/renderer/ngl/` | einziger Ort mit NGL-Importen |
| Benutzeroberfläche | `src/ui/` | – |
| Molekülbibliothek | `src/library/`, `public/molecules/`, `tools/` | Metadaten ja |
| Import/Export | `src/core/import.ts`, `formats/`, `sdf-writer.ts`; PNG-Export im Adapter | ja |
| SCORM | `src/scorm/scorm.ts` | ja |
| Build und Auslieferung | `vite.config.ts`, `scripts/` | – |

Die Renderer-Schnittstelle deckt Laden, Ebenen/Repräsentationen, Modellüberblendung, Strukturkoordinaten, Kamera (lesen, teilweise setzen, Grundansicht), Auswahl, Bildexport, Größenänderung, Kontextverlust und Freigabe ab.

## 3. Darstellungsfunktionen

| Anforderung | Status | Umsetzung |
| --- | --- | --- |
| Stabmodell, Kugel-Stab-Modell, Kalottenmodell | umgesetzt | eine Ebene „Atommodell“ aus zwei NGL-Darstellungen (Stäbe `licorice`, Kugeln `spacefill`) |
| Stufenlose Übergänge | umgesetzt | Regler 0…2; ändert nur Radien (`renderer/blend.ts`), Geometrie nachweislich unverändert (Browser-Test) |
| Hyperball | umgesetzt | Ebene „Hyperball“ (NGL `hyperball`) |
| Moleküloberflächen, transparent | umgesetzt | Ebene „Moleküloberfläche“, Arten: Moleküloberfläche (SES), lösungsmittelzugänglich (SAS), Van-der-Waals; Deckkraft 10–100 % |
| Cartoon/Ribbon, Backbone | umgesetzt | Ebenen „Bänder (Cartoon)“, „Band (Ribbon)“, „Rückgrat“; zusätzlich „Basen“ für Nukleinsäuren |
| Farbe nach Element, Kette, Sekundärstruktur | umgesetzt | dazu „Regenbogen“ (N→C) und „Einfarbig“ |
| Kombination mehrerer Repräsentationen | umgesetzt | Ebenenverwaltung im Werkzeugbereich |
| H-Atome ein/aus | umgesetzt | Dock; Taste H |
| Hell- und Dunkelmodus | umgesetzt | Oberfläche und 3D-Hintergrund; Wahl wird lokal gemerkt |
| PNG-Export | umgesetzt | 1×, 2×, 4×, wahlweise durchsichtiger Hintergrund; aktive Ansicht |
| Überblendung ändert Geometrie nicht | umgesetzt | Test „Modellregler …“: Koordinaten in NGL vor/nach 5 Reglerstellungen bitgleich |
| Kalotten mit konsistenten vdW-Radien | umgesetzt | Bondi (1964), H 1,10 Å; dieselbe Tabelle für Core und NGL (`radiusType: data`); bei t = 2 Faktor exakt 1 |
| Mehrfach- und aromatische Bindungen fachlich korrekt | umgesetzt | Doppel- und Dreifachbindungen als zwei bzw. drei Stäbe; Aromaten wahlweise „delokalisiert“ (Kreis im Ring) oder als Grenzformel; Kekulisierung von SDF-Typ 4 und MOL2 „ar“ |
| Zuerst NGL-Funktionen nutzen | umgesetzt | eigene Grafik nur für Aromatenkreis, Koordinatenachsen, Messlinie (NGL `Shape`) |

## 4. Interaktion

| Anforderung | Status | Umsetzung |
| --- | --- | --- |
| Drehen, Zoomen, Verschieben (Maus, Touch) | umgesetzt | NGL-Kamerasteuerung; strukturverändernde NGL-Mausaktionen (Strg+Umschalt+Ziehen) entfernt |
| Atomauswahl | umgesetzt | Klick bzw. Antippen; bis zu drei Atome mit Abstand (pm/Å) und Winkel. **NGL 2.5.0 meldet Antippen auf Touch-Geräten nicht** – der Adapter erkennt Tippen selbst (Pointer-Events) |
| Zentrierung, Reset | umgesetzt | „Zentrieren“ (auf Molekül oder ausgewähltes Atom), „Zurücksetzen“ (Startausrichtung, zentriert) |
| Standardansichten | umgesetzt | vorne, hinten, oben, unten, links, rechts (bezogen auf die Achsen der Datei) |
| Automatische Rotation | umgesetzt | „Drehen“ |
| Perspektivisch / orthografisch | umgesetzt | Werkzeuge → Ansicht |
| Definierte Rotationen um x, y, z | umgesetzt | 15°, 45°, 90°, 180°, je Richtung; Strukturtransformation im Core |
| Spiegelungen an XY, XZ, YZ | umgesetzt | echte Koordinatenspiegelung (Determinante −1); geprüft über Händigkeit und Deckungsgleichheit L↔D-Milchsäure |
| Rückgängig | umgesetzt | schrittweise (Strg+Z) und „Originallage“ |
| Vollbild/maximiert | umgesetzt | Präsentationsmodus (Fullscreen-API, sonst maximiert) |
| Kamera ≠ Strukturtransformation, Originaldaten unverändert | umgesetzt | Kamera nur über NGL-Viewer; Struktur über `TransformStack` aus den eingefrorenen Originalen; Test prüft Kamera unverändert nach Strukturdrehung |

## 5. Geteilte Ansicht

| Anforderung | Status | Umsetzung |
| --- | --- | --- |
| Zwei unabhängig nutzbare Ansichten | umgesetzt | eigenes Molekül, eigene Ebenen, eigene Transformationen je Ansicht |
| Optionale Kopplung Drehung, Zoom, Verschiebung, Darstellung | umgesetzt | Schalter „Blickrichtung, Maßstab, Bildausschnitt, Darstellung“; Zoom und Verschiebung relativ zur jeweiligen Grundansicht, Verschiebung mit der Molekülgröße skaliert; Bearbeitungsziel „Bearbeiten A \| B“ im Dock; Projektion, Qualität und Hell/Dunkel bewusst global (Entscheidung Lehrkraft, 0.1.1) |
| Individuelle Transformationen und Reset | umgesetzt | Werkzeugbereich wirkt auf die aktive Ansicht; Reset-Knopf je Ansicht |
| Kennzeichnung der aktiven Ansicht | umgesetzt | Rahmen in Akzentfarbe, Etikett A/B, Hinweis im Werkzeugbereich |
| Responsives Layout | umgesetzt | nebeneinander; im Hochformat (≤ 900 px) übereinander |
| Keine Rückkopplungsschleifen | umgesetzt | Nachführen mit `skipSignal`; Test zählt Ereignisse der Zielansicht (0) |
| Zweiter Renderer erst beim Aktivieren, Freigabe beim Schließen | umgesetzt | Test: Canvas- und WebGL-Kontextzahl; 25-maliges Umschalten ohne Lecks |

## 6. Import und Bibliothek

| Anforderung | Status | Umsetzung |
| --- | --- | --- |
| Drag-and-drop, Dateidialog | umgesetzt | Ablegen in die Ansicht unter dem Zeiger |
| SDF, MOL2, PDB, mmCIF; zusätzlich MOL, XYZ | umgesetzt | Formatvarianten und Grenzen: `SCIENTIFIC_STANDARDS.md` Abschnitt 5; auch `.gz` |
| Nur lokale Verarbeitung | umgesetzt | Dateien werden im Browser gelesen; CSP `connect-src 'self'`; Test: keine externen Anfragen |
| Katalog ≈ 40 Strukturen | umgesetzt | 47 Strukturen (40 klein, 7 Makromoleküle) in fünf Bereichen |
| Quellen, IDs, Stereochemie, Lizenz | teilweise | `MOLEKUELDATEN.md`; PubChem-CIDs und experimentelle Gasphasenwerte **nicht online abgeglichen**; drei PDB-Dateien in älterer Revisionsform |
| Asymmetrische vs. biologische Einheit | umgesetzt | Erkennung aus mmCIF/PDB, Umschalter nur bei Abweichung; in der biologischen Einheit sind Auswahl, Messen sowie Drehen und Spiegeln gesperrt (Entscheidung Lehrkraft, 0.1.1) |
| Myoglobin als Teststruktur | **offen** | keine unveränderte Myoglobin-Datei erreichbar (siehe `MOLEKUELDATEN.md`) |

## 7. Benutzeroberfläche (Auftrag und UI/UX-Ergänzung)

| Anforderung | Status | Umsetzung |
| --- | --- | --- |
| NGL-Oberfläche nicht als Vorlage | umgesetzt | eigene Oberfläche, keine NGL-GUI-Bestandteile, keine NGL-Begriffe |
| Konsistente Symbolbibliothek | umgesetzt | Lucide 1.89 (ISC), lokal gebündelt |
| Häufige Funktionen als beschriftete Schaltflächen | umgesetzt | Dock und Kopfleiste mit Symbol und Text; auf schmalen Bildschirmen Text unter dem Symbol |
| Keine verschachtelten Dropdown- und Kontextmenüs | umgesetzt | kein `<select>`, keine Kontextmenüs; segmentierte Schaltflächen, Schalter, Regler |
| Visuelle Vorschauen der Darstellungsformen | umgesetzt | eigene SVG-Vorschaubilder (Stab, Kugel-Stab, Kalotte, Bänder, Oberfläche …) |
| Ebenenverwaltung | umgesetzt | Liste mit Vorschau, Sichtbarkeit, Farbe, Deckkraft, Bereich, Oberflächenart |
| Erweiterte Einstellungen nur bei Bedarf | umgesetzt | „Werkzeuge“ als einblendbare Überlagerung (Ebenen, Drehen & Spiegeln, Ansicht, Strukturinfo) |
| Deutsche Fachbegriffe | umgesetzt | z. B. „Bänder“, „Rückgrat“, „Moleküloberfläche“, „Asymmetrische Einheit“ |
| Funktionen je Molekültyp | umgesetzt | klein: Modellregler, H, Aromaten; Protein/Nukleinsäure: Schnellwahl, Farben, Liganden, Einheit |
| Touch im ersten Entwurf | umgesetzt | Ziele ≥ 44 px (Test in Dock, Kopfleiste und Werkzeugbereich; auch bei 320 × 568 px), Tippen-Auswahl, Gesten über NGL; einmaliger Einstiegshinweis |
| Keine dauerhaften Seitenleisten, maximale 3D-Fläche | umgesetzt | schwebende Leisten; verdeckt 11,8 % (1440×900) bzw. 20,7 % (1080×810) |
| Präsentationsmodus | umgesetzt | blendet alles bis auf „Beenden“ aus; Esc |
| Ständig sichtbar: Molekülauswahl, Import, Einzel/Split, Darstellung, Regler, Zentrieren, Reset | umgesetzt | Kopfleiste und Dock |
| Tooltips, Tastatur, Kontraste | umgesetzt | `title` + `aria-label`; Tastenkürzel; Pfeiltasten in Auswahlgruppen und Reitern; Fokus kehrt nach Dialogen zurück; Fokusrahmen; Textkontraste nach WCAG berechnet: 4,6:1 (gedämpfter Text hell) bis 16:1; keine Messung auf Geräten |
| Kräftige Farben, plastische Schattierung, dezente Glanzlichter, Kantenglättung | umgesetzt | NGL-Impostoren, Rauheit 0,45, MSAA; im Ruhezustand 8-fach überabgetastetes Standbild (NGL) |
| Qualitätsprofile Standard/Präsentation | umgesetzt | Standard: Pixeldichte ≤ 2, Qualität „medium“; Präsentation: Pixeldichte ≤ 3, „high“ |
| Keine aufwendigen UI-Animationen, keine unnötigen Neuberechnungen | umgesetzt | keine CSS-Übergänge; Regler ändert nur Radien-Puffer (CPU ≈ 2 ms bei 4779 Atomen) |

## 8.–9. Browser, Performance, Auslieferung

| Anforderung | Status | Umsetzung |
| --- | --- | --- |
| Firefox, Chrome, Edge, Safari macOS/iPadOS | teilweise | automatisiert nur Chrome (inkl. iPad-Emulation); Firefox/WebKit-Projekte vorbereitet (`PW_ALL_BROWSERS=1`), hier nicht ausführbar |
| Hochauflösende Displays, GPU-Speicher, Kontextverlust, Größenänderung, wiederholtes Laden | umgesetzt | Pixeldichte-Begrenzung, Kontextverlust mit Wiederaufbau, ResizeObserver, Lecktests |
| Web-Version und SCORM 1.2 aus einer Codebasis | umgesetzt | `npm run package` → `release/` |
| Alles lokal, relative Pfade, Unterverzeichnis, iframe | umgesetzt | `base: './'`; Tests aus `/schule/chemie/molekuele/` und im iframe; zusätzlich per Doppelklick (`file://`) |
| Keine CDN, Telemetrie, Konten, externen APIs, Backend | umgesetzt | CSP; Netzwerktest. Hinweis: NGL enthält ungenutzte Datenbank-URLs als Zeichenketten |
| SCORM beeinträchtigt Standalone nicht | umgesetzt | ohne LMS keine Aufrufe (Test) |

## 10. Nicht Bestandteil von 0.1

Didaktische Spezialanwendungen, EPA/VSEPR, Elektronendichte, Orbitale, ESP, Molekulardynamik, Kraftfeldoptimierung im Browser, automatische R/S-Nomenklatur, Lernaufgaben, externe Datenbanksuche – nicht umgesetzt, keine Platzhalter.

**Abweichung von den SiVex-Gestaltungsregeln (`docs/QUALITY.md`):** Der Viewer hat keine verschiebbare Trennlinie zwischen Bühne und Bedienfeld, weil es kein dauerhaftes Bedienfeld gibt. Das ist so gewollt (UI/UX-Ergänzung: „keine dauerhaft geöffneten Seitenleisten“). Lernstruktur mit Protokoll, Trainer und Heftzusammenfassung ist für 0.1 ausdrücklich ausgeschlossen.
