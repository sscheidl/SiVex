# Unabhängiger Review des SiVex Molecular Viewer 0.1.0

> Bericht von Codex, unverändert übernommen (nur relative Links an den Ablageort angepasst). Umsetzung: [Molekülbetrachter 0.1.1](../../CHANGELOG.md).

Prüfdatum 9. Dezember 2026 · Branch `feature/molecular-viewer-0.1` · Commit `e8668a82552f223cac1e4214b95f5556ab3d59aa`

## Gesamtbeurteilung

**HOLD – failed für die Unterrichts- und mebis-Freigabe.** Der Prototyp ist auf dem geprüften Web-Build nutzbar. Kleine Moleküle lassen sich darstellen und vermessen, Koordinatentransformationen funktionieren auf der asymmetrischen Einheit, und beide Ansichten können unterschiedliche Strukturen zeigen. Die Abweichungen betreffen vor allem Grenzen und Übergänge, die im Unterricht vorkommen können. Die biologische Einheit liefert bei Auswahl und Transformation instanzübergreifend falsche Geometrie, und bestimmte Importfehler können eine bereits geöffnete Struktur verdrängen. Das SCORM-Archiv startet in einer LMS-Attrappe. Die referenzierten Validierungsdateien fehlen.

Gelesen wurden [HANDOVER.md](../../HANDOVER.md), [SPECIFICATION.md](../../docs/SPECIFICATION.md), [ARCHITECTURE.md](../../docs/ARCHITECTURE.md), [SCIENTIFIC_STANDARDS.md](../../docs/SCIENTIFIC_STANDARDS.md), [TEST_PLAN.md](../../docs/TEST_PLAN.md), die vorhandenen Test- und Datennachweise, [SiVex-Architektur](../../../../docs/ARCHITECTURE.md), [Qualitätsregeln](../../../../docs/QUALITY.md), [iPad-Regeln](../../../../docs/decisions/2026-10-30-ipad-bedienregeln.md) und [mebis-Konventionen](../../../../docs/MEBIS.md). Im ausgecheckten Git-Baum und in den übergeordneten Workspace-Verzeichnissen wurde keine `AGENTS.md` gefunden. Der Review umfasst Quellcode, Produktions-Build, mitgelieferte Tests, zusätzliche Playwright-Interaktionen, separat entpackte Pakete und unabhängige Quellenabgleiche. Der Bericht ist die einzige Repository-Änderung dieser Runde. Der UI/UX-Entwurf unten konkretisiert die nächste Runde.

### Einstufung

| Stufe | Bedeutung |
| --- | --- |
| P0 | Freigabesperre für die betroffene Funktion, etwa falsche Messergebnisse oder Verlust der aktuellen Ansicht |
| P1 | Vor einem Unterrichtspilot beheben oder betroffene Funktion eindeutig begrenzen |
| P2 | Nach den Freigabesperren verbessern |
| Beobachtet | Im Produktions-Build, im Archiv oder anhand reproduzierbarer Prüfdaten nachgewiesen |
| Codebefund | Folgt direkt aus dem Code, ohne vollständigen Browser-Nachweis für alle Varianten |
| Risiko | Plausible Folge, im geprüften Szenario nicht beobachtet |
| Offen | Prüfung mangels Gerät, Infrastruktur oder vollständigem Nachweis ausstehend |

## Kritische Fehler

### K1 · Gültiger Import innerhalb der angegebenen Grenze verdrängt die aktuelle Struktur · P0 · beobachtet

XYZ mit 999 Atomen erscheint. Beim nächsten Import mit 1.000 Atomen erscheint „Das Molekül konnte nicht angezeigt werden“ mit `writeMolfile: V2000 erlaubt höchstens 999 Atome und Bindungen`. Die Ansicht ist anschließend leer. Der Core erlaubt bis zu 2.000 Atome, der NGL-Adapter schreibt kleine Moleküle immer als V2000 und entfernt die alte Komponente vor der Konvertierung. Dieselbe technische Grenze gilt für 1.000 oder mehr Bindungen, auch bei höchstens 999 Atomen. Eine Fehlermeldung im Core bewahrt das vorherige Molekül in den vorhandenen Tests. Ein Fehler im Renderer tut das gegenwärtig nicht. [Importgrenzen](../../src/core/import.ts#L14) · [Ladevorgang](../../src/ui/pane.ts#L94) · [Renderer](../../src/renderer/ngl/ngl-renderer.ts#L121) · [V2000-Writer](../../src/core/sdf-writer.ts#L18)

**Reproduktion.** Die folgenden beiden Dateien nacheinander über **Datei öffnen** importieren. Die Abstände vermeiden erratene Bindungen. Erwartet wird eine Darstellung beider Dateien gemäß veröffentlichter Grenze oder eine erklärende Abweisung bei erhaltenem vorherigem Modell.

```bash
python3 - <<'PY'
from pathlib import Path
for n in (999, 1000):
    atoms = '\n'.join(f'He {i % 10 * 3} {i // 10 % 10 * 3} {i // 100 * 3}' for i in range(n))
    Path(f'{n}.xyz').write_text(f'{n}\nPrüfmolekül\n{atoms}\n')
PY
```

**Abhilfe.** Vor dem Renderwechsel das Datenformat gegen die tatsächlichen Renderer-Grenzen prüfen. Akzeptierte Dateien bis zur dokumentierten Grenze ohne V2000-Verlust übergeben. Neue Struktur und vorherigen Ansichtszustand erst nach erfolgreicher Renderer-Initialisierung austauschen.

### K2 · Leere PDB-Koordinaten passieren die Validierung · P0 · beobachtet

Im PDB-Übersichtsparser ergibt `Number('        ')` den Wert 0. NGL liest dasselbe leere Feld als `NaN`. Der Viewer meldete den Import als erfolgreich, obwohl die erste X-Koordinate und alle vier Komponenten der Startorientierung im NGL-Zustand ungültig waren. Ein leeres Koordinatenfeld ist für die Anwender schwerer zu erkennen als ein Textwert und reicht zur Reproduktion. [PDB-Parser](../../src/core/formats/macro.ts#L63) · [NGL-Koordinaten und Startansicht](../../src/renderer/ngl/ngl-renderer.ts#L131)

**Reproduktion.** In [crambin-ausschnitt.pdb](../../tests/e2e/fixtures/crambin-ausschnitt.pdb) bei der ersten `ATOM`-Zeile Spalten 31–38 durch acht Leerzeichen ersetzen. Als neue Datei importieren. Erwartet wird eine Zeilenmeldung bei weiterhin intaktem Altmodell. Beobachtet wurden die Öffnungsbestätigung, `NaN` im Atomspeicher und eine ungültige Startorientierung.

**Abhilfe.** Leere Felder vor der numerischen Konvertierung ablehnen. Endlichkeit und Atomzahl zusätzlich am tatsächlich von NGL geparsten Koordinatenfeld prüfen, bevor das Modell in die Ansicht übernommen wird.

## Wissenschaftliche Fehler

### W1 · Biologische Baugruppen verlieren Instanzgeometrie bei Auswahl und Transformation · P0

**Beobachtet.** Eine Testdatei mit zwei Atomen und zwei PDB-`BIOMT`-Operatoren erzeugte in NGL zwei Instanzen. Zwei Klicks auf dasselbe Quellatom in Original und Kopie wählten es erst aus und dann wieder ab. Der Abstand der beiden Punkte beträgt 8 Å. Ein Klick auf C1 in der ersten und C2 in der zweiten Kopie ergab in der Auswahlkarte 1,500 Å für die sichtbaren Positionen (0, 0, 0) und (1,5, 8, 0). Geometrisch sind es 8,139 Å. NGL liefert für das Picking eine Instanz. Der Adapter speichert nur den Quellindex und Koordinaten aus der asymmetrischen Einheit. Messlinie, Zentrieren und Auswahl basieren auf derselben reduzierten Information. [Picking](../../src/renderer/ngl/ngl-renderer.ts#L407) · [Auswahl und Messung](../../src/ui/pane.ts#L188) · [Messlinie](../../src/renderer/ngl/ngl-renderer.ts#L373)

**Beobachtet.** `setPositions()` transformiert die asymmetrische Einheit und behält die NGL-Instanzoperatoren bei. Für eine starre Transformation `T` der dargestellten Baugruppe ist die Reihenfolge `T(A(p))` für den Instanzoperator `A` erforderlich. Die aktuelle Reihenfolge `A(T(p))` ist im Allgemeinen verschieden. Eine um +90° um Z gedrehte Translation von +8 Å entlang Y müsste als relative Verschiebung von −8 Å entlang X erscheinen. Gemessen blieb der Versatz (0, 8, 0) Å. Zusätzlich entscheidet sich die UI fest für `BU1`, während die mmCIF-Vorprüfung den ersten vorkommenden Assembly-Eintrag bewertet. Dateien mit anders nummerierten bzw. anders sortierten Einheiten sind dafür ein eigener offener Grenzfall. [Strukturtransformation](../../src/renderer/ngl/ngl-renderer.ts#L301) · [mmCIF-Vorprüfung](../../src/core/formats/macro.ts#L206) · [Auswahl der Einheit](../../src/ui/app.ts#L659)

**Reproduktion.** In der folgenden Datei **Werkzeuge → Ansicht → Biologische Einheit** wählen, die Werkzeuge schließen und zum Einpassen herauszoomen. Entsprechende Atome in beiden Kopien antippen. Das Beispiel enthält eine Identitätsoperation und eine Verschiebung um 8 Å. Für den Transformationstest **Werkzeuge → Bewegen → Z-Achse +90°** wählen und den Vektor zwischen den Kopien anhand der NGL-Instanzmatrix und der Atomposition vergleichen.

```text
HEADER    GEOMETRIEPRUEFUNG                       09-DEC-26   0TST
REMARK 350 BIOMOLECULE: 1
REMARK 350 APPLY THE FOLLOWING TO CHAINS: A
REMARK 350   BIOMT1   1  1.000000  0.000000  0.000000        0.00000
REMARK 350   BIOMT2   1  0.000000  1.000000  0.000000        0.00000
REMARK 350   BIOMT3   1  0.000000  0.000000  1.000000        0.00000
REMARK 350   BIOMT1   2  1.000000  0.000000  0.000000        0.00000
REMARK 350   BIOMT2   2  0.000000  1.000000  0.000000        8.00000
REMARK 350   BIOMT3   2  0.000000  0.000000  1.000000        0.00000
HETATM    1  C1  UNL A   1       0.000   0.000   0.000  1.00 10.00           C
HETATM    2  C2  UNL A   1       1.500   0.000   0.000  1.00 10.00           C
CONECT    1    2
END
```

**Abhilfe.** Auswahl und Messungen über `Atomindex + Instanz` und Koordinaten der dargestellten Baugruppe führen. Transformationen auf die gesamte Baugruppe anwenden und für Aufbau, Picking und Messung ein gemeinsames Koordinatensystem verwenden. Bis dahin Messung und Strukturtransformation in abweichender biologischer Einheit mit verständlicher Begründung sperren.

### W2 · Formalladungen sind in der Oberfläche unsichtbar · P1 · beobachtet

Kohlenstoffmonoxid enthält im Core und in NGL die korrekten Formalladungen C⁻ und O⁺. Nach Klick auf C steht in der Auswahl „C Kohlenstoff“. Unter **Info** steht lediglich „Dreifachbindung mit Formalladungen“. Der fachliche Standard verspricht, die Ladungen anzuzeigen. Bei Salpetersäure ist derselbe UI-Pfad betroffen. [Fachstandard](../../docs/SCIENTIFIC_STANDARDS.md#3-bindungen) · [Atomdaten im Adapter](../../src/renderer/ngl/ngl-renderer.ts#L418) · [Auswahlkarte](../../src/ui/app.ts#L516)

**Reproduktion.** Kohlenstoffmonoxid aus dem Katalog öffnen, den grauen und den roten Atommittelpunkt anklicken und Auswahlkarte sowie **Werkzeuge → Info** lesen. Formalladung in die Daten zur Auswahl aufnehmen und dort als vorzeichenbehaftete Ladung ausweisen.

### W3 · Darstellung und Erklärung der Modelle haben Randabweichungen · P1/P2

- **Radien, beobachtet im Katalog.** Der Modellregler verändert die Render-Radien ohne Änderung der NGL-Atomkoordinaten. Bei Kalotte sind C = 1,70 Å, O = 1,52 Å und H = 1,10 Å im NGL-Pfad hinterlegt. Die Aussage „Kugeln liegen im Stab verborgen“ gilt laut Formel nur bis etwa 2,125 Å und nur dort, wo sie vom Stab bzw. seinen Endkugeln abgedeckt werden. Für Kalium ergibt der Faktor 0,08 bereits 0,220 Å gegenüber einem Stabradius von 0,170 Å. Das ist ein Codebefund für importierte Elemente, kein Fehler der kalibrierten Kalottenradien. [Radii-Tabelle](../../src/core/elements.ts#L21) · [Interpolation](../../src/renderer/blend.ts#L12) · [NGL-Darstellungen](../../src/renderer/ngl/ngl-renderer.ts#L200)
- **Aromatenkreis, beobachtet.** Bei Benzol **Werkzeuge → Ebenen → Atommodell** öffnen und die Deckkraft auf 10 % setzen. Beide NGL-Repräsentationen des Atommodells übernehmen 0,1. Der zum selben Modell gehörende Kreis bleibt bei 1,0 und dominiert das Bild. Deckkraft und Sichtbarkeit des Rings aus der zugehörigen Ebene ableiten. [Ebenenregler](../../src/ui/app.ts#L581) · [Aromatenkreis](../../src/renderer/ngl/ngl-renderer.ts#L314)
- **Spiegelebene, Codebefund.** Die Mathematik spiegelt korrekt um eine zum Dateikoordinatensystem parallele Ebene durch das arithmetische Atomzentrum. Der Tooltip „z wird zu −z“ gilt in relativen Koordinaten um diesen Mittelpunkt. Für absolute Dateikoordinaten ist es `z′ = 2·z̄ − z`. Im Unterricht kann „Koordinatenebene durch die Molekülmitte“ zusammen mit der eingeblendeten Achse Missverständnisse vermeiden. [Transformationsmatrix](../../src/core/transform.ts#L51) · [Bezugspunkt](../../src/core/transform.ts#L87) · [Tooltip](../../src/ui/app.ts#L626)
- **Breite der Formate, beobachtet.** Eine abgebrochene V3000-Datei mit `M  V30 COUNTS 3 2 0 0 0` und zwei Atomzeilen wurde als erfolgreich geöffnet gemeldet und als Modell mit zwei Atomen gezeigt. Der Parser ignoriert `COUNTS` und akzeptiert unvollständige Blöcke, fehlende eindeutige Atom-IDs und unbekannte Bindungstypen ohne passende Meldung. Zur Reproduktion den Atomblock einer V3000-Datei nach zwei von drei deklarierten Atomen abschneiden, einschließlich `END ATOM`, Bindungsblock, `END CTAB` und `M  END`. Tests sollten die Mindeststruktur und den Erhalt des alten Modells bei Abbruch prüfen. [V3000-Parser](../../src/core/formats/sdf.ts#L88) · [Formatstandard](../../docs/SCIENTIFIC_STANDARDS.md#5-unterstützte-dateiformate)

## Funktionale Fehler

### F1 · Anzeigen nach Molekülwechsel und Wiederaufbau können vom Renderer abweichen · P1 · beobachtet

| Reproduktion | Beobachtung |
| --- | --- |
| **Drehen** aktivieren und im Katalog von Ethanol zu Wasser wechseln | Schalter und Pane-Zustand zeigen „aus“. Die NGL-Kamera dreht sich weiter, gemessen anhand unterschiedlicher Quaternionen im Abstand von 500 ms. |
| Zwei Atome von Wasser auswählen, den WebGL-Kontext mit `WEBGL_lose_context` verlieren lassen und **Darstellung neu aufbauen** klicken | Die Karte zeigt die alte Auswahl weiter an. Im neuen Renderer fehlen Hervorhebung und Messlinie. |
| Bei Benzol ein Atom auswählen und **Werkzeuge → Ansicht → Grenzformel** wählen | Die Auswahlkarte bleibt stehen, die NGL-Markierung verschwindet nach dem erneuten Laden. |
| In Wasser ein H-Atom auswählen und dann **H-Atome** ausschalten | Das H-Atom verschwindet aus der Modellebene. Seine separate Auswahlkugel bleibt sichtbar und die Auswahlkarte zeigt weiterhin H. |

Die Ursache ist der uneinheitliche Lebenszyklus von Pane-Zustand und NGL-Ressourcen. Den Lade- und Wiederaufbaupfad mit einer gemeinsamen Wiederherstellung für Animation, Auswahl, Kamera und Transformation versehen. Beim Ausblenden von Atomen die Auswahl entsprechend bereinigen oder ihren sichtbaren Status eindeutig anzeigen. [Pane laden](../../src/ui/pane.ts#L94) · [Wiederaufbau](../../src/ui/pane.ts#L225) · [NGL-Optionen und erneutes Laden](../../src/renderer/ngl/ngl-renderer.ts#L264) · [NGL-Hervorhebung](../../src/renderer/ngl/ngl-renderer.ts#L373)

### F2 · Split-Kopplung ist teilweise global bzw. inkonsistent · P1

- **Projektion, beobachtet.** Wasser laden, **Geteilt** wählen, **Drehung** und **Zoom** ausschalten und **Verschiebung** sowie **Darstellung** ausgeschaltet lassen. **Werkzeuge → Ansicht → Orthografisch** setzt A und B gleichzeitig um, obwohl der Werkzeugbereich „Gilt für Ansicht A“ anzeigt. Das Thema und die Qualitätsstufe sind ebenfalls global konfiguriert. Die Projektion beeinflusst den Vergleich der beiden Ansichten und benötigt eine eindeutige Geltung. [Projektionszustand](../../src/ui/app.ts#L334) · [Werkzeugziel](../../src/ui/app.ts#L537)
- **Erstöffnung und Referenz, beobachtet.** Beim Öffnen von **Geteilt** übernimmt B absolute Kameraeigenschaften von A. Bei Wasser im Fenster 1280 × 800 erhielt B eine Distanz von 12,215 bei eigener Grunddistanz von 12,773. A stand auf seiner Grunddistanz von 12,215. Das gewünschte Verhältnis zum eigenen Einpassen gilt erst ab der nächsten Synchronisation. Der Initialisierungspfad setzt auch die Verschiebung, wenn deren Schalter aus ist. [Split-Initialisierung](../../src/ui/app.ts#L133) · [Relative Kopplung](../../src/ui/app.ts#L157)
- **Liganden, beobachtet.** Hämoglobin in A und B laden, bei ausgeschalteter Darstellungskopplung die Liganden in A ausblenden und B aktivieren. Dann **Darstellung** koppeln und **Liganden** anklicken. Die beiden Schalterzustände wechseln von `[aus, ein]` auf `[ein, aus]`. Der Handler invertiert jede Ansicht einzeln. Für diese Aktion sollte der Zielzustand aus der aktiven Ansicht abgeleitet und auf beide angewendet werden. [Liganden-Umschalter](../../src/ui/app.ts#L292)
- **Schnelles Schließen, beobachtet.** Hämoglobin laden und `S` rasch paarweise drücken. Nach acht Öffnungs-/Schließpaaren blieben ein Canvas und ein aktiver WebGL-Kontext. Währenddessen erschien „Es ist ein unerwarteter Fehler aufgetreten. Ansicht geschlossen“. Die asynchrone Split-Initialisierung versucht nach dem absichtlichen Schließen noch, die Kamera auf B anzuwenden. Einen beendeten Ladevorgang als regulären Abbruch behandeln. [Split-Initialisierung](../../src/ui/app.ts#L133) · [Pane-Freigabe](../../src/ui/pane.ts#L249)
- **Verschiebung, Codebefund.** Der Versatz wird zur Grundansicht hinzuaddiert, in absoluten Szeneneinheiten. Damit wird derselbe Å-Versatz für Moleküle verschiedener Größe übertragen. Zudem ersetzt **Zentrieren** ohne Auswahl die Referenzkamera. Eine konsistente Kopplung benötigt eine fest definierte Referenz und eine definierte Normierung des Versatzes. [Kamerakopplung](../../src/ui/app.ts#L157) · [Grundkamera](../../src/renderer/ngl/ngl-renderer.ts#L455)

### F3 · Touchziele und Tastaturnavigation decken die Anforderungen teilweise ab · P1

Auf 320 × 568 CSS-Pixeln sind die Rücksetzknöpfe im Split-Modus mit Hämoglobin teilweise verdeckt. Für beide Knöpfe ging der Treffer an ihrem Mittelpunkt an eine darüberliegende Leiste. Die Vorschauknöpfe „Bänder“ und „Oberfläche“ werden an den Seiten abgeschnitten. Bei 390 × 844 zeigten die Screenshots beide Modelle teilweise unter den Leisten, obwohl alle Knopfmittelpunkte erreichbar waren. Die Leisten und Pane-Labels brauchen gegenseitig reservierten Platz. Die vorhandene Layoutprüfung lässt 36 px gelten. Die Viewer-CSS definiert für Segment- und Symbolknöpfe 36–38 px, obwohl der UI-Nachweis Mindestziele von 44 px nennt. [Split-Badge](../../src/ui/app.ts#L428) · [Bedienelemente im CSS](../../src/styles/app.css#L78) · [Layouttest](../../tests/e2e/touch-layout.spec.ts#L59)

Per Tab sind die üblichen Schaltflächen erreichbar. Pfeil rechts bewegte den Fokus weder von „Einzeln“ noch vom Reiter „Ebenen“. Für die als Radiogruppe bzw. Tabs ausgezeichneten Elemente fehlt die zugehörige Pfeiltastennavigation. Ansicht A oder B wird durch `pointerdown` oder über das Ladeziel im Katalog ausgewählt, ohne direkt fokussierbare Umschaltung des Werkzeugziels. Die Atomauswahl erfordert einen Zeiger. Für Tastaturbedienung und assistive Technik sind die fehlenden Interaktionen eigene Abnahmekriterien. [Segmentierte Schaltflächen](../../src/ui/app.ts#L385) · [Werkzeug-Tabs](../../src/ui/app.ts#L537) · [Aktive Ansicht](../../src/ui/app.ts#L112)

## Performance und Ressourcen

Die Messungen verwenden Software-WebGL. Sie charakterisieren den geprüften Build in der Cloud und liefern keine Gerätefreigabe. Die genaue Bildrate, der JS-Heap und die WebGL-Kontextzählung stehen in der Testübersicht. GPU-Speicher wurde nicht separat gemessen.

- **Modellregler mit Auswahl, beobachtet.** Für Stäbe und Kugeln werden beim Slider vorhandene Parameter aktualisiert. Ist ein Atom ausgewählt, ruft jedes Slider-Ereignis dagegen `setHighlight()` auf. Nach Auswahl von zwei Atomen in Wasser und einem einzelnen Pfeiltastenschritt am Regler waren sowohl Auswahlkugel als auch Messlinien-Objekt neu instanziiert. Der Performance-Test misst ausschließlich ohne Auswahl. Sichtbarkeitswechsel und Deckkraft nehmen ebenfalls den allgemeinen Ebenenpfad, der den Aromatenkreis neu erzeugt. Auswahl und Ring mit eigenen Aktualisierungspfaden versehen und die Repräsentationen aus dem Slider-Pfad heraus wiederverwenden. [Slider](../../src/renderer/ngl/ngl-renderer.ts#L249) · [Hervorhebung](../../src/renderer/ngl/ngl-renderer.ts#L373) · [Leistungstest](../../tests/e2e/performance.spec.ts#L23)
- **Importgrenzen greifen spät, Risiko.** `File.arrayBuffer()` liest die ganze Datei vor der Prüfung. Gzip wird vollständig materialisiert, bevor die Grenze von 240 MiB für entpackte Daten greift. Der mmCIF-Übersichtsparser materialisiert alle Tabellen und der Core prüft die Makro-Atomgrenze danach. Große Eingaben können in der Spitze den Browser belasten. Eine absichtliche Speichererschöpfung wurde nicht durchgeführt. `File.size` vor dem Lesen prüfen, Entpackung beim Erreichen der Grenze abbrechen und Zeilen bzw. Atomgrenzen bereits beim Einlesen prüfen. [Dateilesen](../../src/ui/pane.ts#L85) · [Gzip](../../src/core/import.ts#L64) · [CIF-Einlesen](../../src/core/formats/macro.ts#L139)
- **Freigabe, Codebefund.** Das Schließen von B entfernt Komponenten, entsorgt die Stage, erzwingt Kontextverlust und leert ihr DOM. Das prüft der vorhandene Wechseltest über Canvas und Kontextzähler. Die NGL-Zähler bilden weder Treiberspeicher noch alle Worker-Zustände ab. Ein separater Fehlerpfad ist eine verspätete Auflösung von `Stage.loadFile()` nach dem Schließen. `this.stage?.removeComponent(comp)` nutzt nach `dispose()` eine auf `null` gesetzte Referenz. Die Übergabe und Entsorgung verspäteter Ergebnisse sollte explizit an die ursprüngliche Stage gebunden werden. Für diesen Pfad ist ein dauerhaftes Leck unbewiesen. [Renderer-Laden](../../src/renderer/ngl/ngl-renderer.ts#L121) · [Renderer-Freigabe](../../src/renderer/ngl/ngl-renderer.ts#L536)
- **Render-Messung, Methodik.** Die Test-Suite zählt `requestAnimationFrame`-Callbacks und nutzt in Chromium die JavaScript-Heap-Metrik. Das bestätigt keine Anzahl tatsächlich neu gezeichneter GPU-Frames. Für den Pilotbetrieb NGL-Renderereignisse, Zeit bis zur sichtbaren Rückmeldung, Heap nach Garbage Collection und reale Geräteleistung getrennt erfassen. [Performance-Suite](../../tests/e2e/performance.spec.ts#L1) · [Heap- und Kontextmessung](../../tests/e2e/helpers.ts#L103)

## Architektur und Wartbarkeit

- **Tragfähige Schichten.** Parser, Elementdaten und geometrische Operationen sind unabhängig von DOM und NGL testbar. Der Einstieg injiziert eine Renderer-Factory, und die NGL-Imports liegen im Adapter. Der öffentliche Renderer-Vertrag ist ein sinnvoller Ansatzpunkt für weitere SiVex-Anwendungen. [Einstieg](../../src/main.ts) · [Renderer-Vertrag](../../src/renderer/types.ts) · [Core](../../src/core/index.ts)
- **Zustand und Bereinigung, P1.** `App` behandelt in rund 795 Zeilen Shell, Werkzeuge, Modale, Import, Tastatur, Kopplung und Export. `Pane` und Adapter halten parallele Zustände für Auswahl, Modell und Optionen. Das erklärt die beobachteten Abweichungen in F1. `App.dispose()` entfernt Beobachter und Renderer, während die von der App an `document` registrierten Tastatur- und Vollbild-Handler bestehen bleiben. Im regulären Einzelstart wurde hier kein Leck gemessen. Bei Wiedereinbettung derselben App-Instanz oder Neumounting bleibt der Lebenszyklus unvollständig. [App-Konstruktor](../../src/ui/app.ts#L66) · [Tastatur](../../src/ui/app.ts#L230) · [App-Freigabe](../../src/ui/app.ts#L786)
- **Typgrenzen und Eigentum, P2.** Der Adapter verwendet `any` für Stage, Komponenten und Picking und greift auf interne NGL-Felder zu. Repräsentationswechsel, Instanzkoordinaten und Ressourcenfreigabe sollten über kleine, typisierte Übergabepunkte gekapselt werden. Das als eingefroren beschriebene `Molecule.positions` ist als typisiertes Array direkt erreichbar und zur Laufzeit veränderbar. Beim Split teilen die Ansichten das Molekülobjekt. Die geprüften UI-Transformationen verwenden eigene Kopien. Für die Wiederverwendung des Core fehlt ein durchgesetzter Eigentumsvertrag. [Renderer-Felder](../../src/renderer/ngl/ngl-renderer.ts#L35) · [Molekülmodell](../../src/core/molecule.ts#L51) · [Split](../../src/ui/app.ts#L133)
- **Testbeobachtung im Release, P2.** `window.sivexViewer.app.testHooks.panes` stellt im Produktions-Build die Komponenten und bei Dateiupload auch das dazugehörige `Molecule.sourceText` auf derselben Origin bereit. Die Browserprüfung hat keine Übertragung beobachtet. Der Diagnosekommentar „enthält keine Daten der Nutzerinnen und Nutzer“ beschreibt die erreichbaren Objekte unzutreffend. Testzugriff für reguläre Release-Builds begrenzen oder per Test-Build aktivieren. [Einstieg](../../src/main.ts#L26) · [Test-Hooks](../../src/ui/app.ts#L781) · [Datenmodell](../../src/core/molecule.ts#L51)

## Datenschutz, Hosting und SCORM

- **Datenschutz unter HTTP, PASS im geprüften Ablauf.** Der Katalog lädt lokale Datenskripte, Import erzeugt lokale Blobs und die UI speichert Themen- und Qualitätspräferenzen lokal. Playwright erfasste beim Laden aller 47 Einträge keine externen HTTP(S)-Anfragen. Der ergänzende Lauf über den zweiten Server erfasste beim Katalog, Dateiimport und den geprüften Interaktionen keine externen Anfragen und keine WebSockets. Die CSP beschränkt `connect-src` auf `'self' blob: data:`. Die externen Abrufe für Quellen und Browser-Installation kamen aus dem Prüfwerkzeug. [CSP](../../index.html#L8) · [Kataloglader](../../src/library/catalog.ts#L76) · [Präferenzen](../../src/ui/app.ts#L19)
- **Statisches Hosting, PASS für den Build.** Der Produktions-Build startete unter `/schule/chemie/molekuele/` auf dem Projekttestserver und unter `/weiterbildung/chemie%20und%20biologie/3d/` auf einem separaten Python-Webserver. Das iframe und die aus dem Paket entpackte Fassung wurden ebenfalls gestartet. Der Projektserver behandelt sein `prefixPath` als dekodierten String. Übergibt man den URL-kodierten Unterpfad direkt als Serverargument, liefert er 404, da er nur den Request dekodiert. Das lässt sich mit einem dekodierten Präfix oder einem üblichen statischen Server vermeiden. [Vite-Pfade](../../vite.config.ts#L76) · [Testserver](../../scripts/serve.mjs#L11)
- **SCORM-Aufbau und Start, PASS.** `unzip -tq` bestätigte die Integrität beider Archive. Das SCORM-Archiv hat 99 Dateien mit Manifest im Stamm und 98 passenden `<file>`-Einträgen. Der Startpunkt `index.html`, Organisations- und Resource-Verweise sowie relative Pfade stimmen. Die 98 Nutzdateien sind mit denen des Web-ZIP bitgleich. In der LMS-Attrappe meldete sich die App genau über `LMSInitialize('')` und `LMSFinish('')` an und ab. Standalone meldet der Adapter keine LMS-Verbindung. [Paketierung](../../scripts/package.mjs#L73) · [LMS-Adapter](../../src/scorm/scorm.ts#L25) · [Pakettest](../../tests/e2e/package.spec.ts)
- **SCORM-Archiv, P1 · HOLD – incomplete.** Das Manifest referenziert `imscp_rootv1p1p2.xsd`, `adlcp_rootv1p2.xsd` und `imsmd_rootv1p2p1.xsd`. Alle fehlen, ebenso das vom IMS-Schema referenzierte `ims_xml.xsd`. Mit getrennt bereitgestellten IMS-CP-/ADL-CP-Referenzdateien aus dem Rustici-Beispiel und einer reinen Namespace-Kompatibilitätsanpassung an dessen altem `ims_xml.xsd` bestand das Manifest die XSD-Prüfung mit libxml2. Es verwendet keine IMS-Metadatenelemente. Das gelieferte ZIP kann seine referenzierten Dateien lokal nicht auflösen. Paket und Validierungsdateien zusammen ausliefern und den Pakettest darauf prüfen lassen. Ob mebis das aktuelle ZIP akzeptiert, bleibt offen. [Manifestgenerator](../../scripts/package.mjs#L75) · [SCORM Content Packaging](https://scorm.com/scorm-explained/technical-scorm/content-packaging/) · [Rustici-Referenzarchiv](https://scorm.com/wp-content/assets/golf_examples/PIFS/ContentPackagingSingleSCO_SCORM12.zip)
- **SCORM-Lebenszyklus, Risiko.** `pagehide` ruft auch bei `event.persisted` `LMSFinish` auf. Eine Wiederaufnahme über den Back-Forward Cache hat keinen eigenen Startpfad. Das hängt von Browser und LMS ab und wurde in mebis nicht geprüft. [LMS-Adapter](../../src/scorm/scorm.ts#L33)

## Build, Lizenzen und Moleküldaten

- **Reproduzierbarkeit, PASS in Linux.** Mit frischem `npm ci --ignore-scripts` unter Node 24.22.3 und zwei separaten Builds nach frischem Install unter Node 22.23.5 ergaben sich dieselben SHA-256-Werte wie in Git. Web-ZIP `7ca8249591784f43bf9a46a253fbc06af2e088fac049141b0e3b66126f181adf`, SCORM-ZIP `5a10b4cc83b84cbd56bbcbc5ac99982cfb26b514cdb179e25c2c5872aac03cc9`. Ein unabhängiger Clean-Build unter anderem Betriebssystem bleibt offen. [Lockfile](../../package-lock.json) · [Prüfsummen](../../release/SHA256SUMS.txt)
- **Deklarierter Node-Bereich, P2 · beobachtet.** `engines.node` lautet `>=20`. Vite 8.4.2 verlangt `^20.19.0 || >=22.12.0`. Unter Node 20.0.0 scheiterte schon `vite --version` am fehlenden Export `node:util.styleText`. Engines und dokumentierten Build-Aufruf auf tatsächlich unterstützte Versionen abstimmen. [App-Engines](../../package.json#L27)
- **MIT-Hinweis für SiVex, P1 · beobachtet.** Beide ZIPs führen im generierten `LIZENZEN.txt` den SiVex-Code auf und verweisen auf die Repository-Lizenz. Der vollständige SiVex-MIT-Text samt Copyright-Hinweis fehlt im ZIP, obwohl der Text die Mitgabe des Copyright- und Erlaubnishinweises verlangt. NGL, three, Mol*, chroma.js, signals, sprintf-js, tslib und Lucide sind in der Datei aufgeführt. Im Bundle sind anhand von Palette `YlGnBu` und Farbwert `fff7bc` auch ColorBrewer-Daten aus chroma.js feststellbar. Der zusätzliche Hinweis aus `chroma-js/LICENSE-colors` fehlt. Die Prüfroutine sollte die vollständigen übernommenen Lizenz- und Copyright-Texte mit den Paketversionen verknüpfen. Einzelquellen und die CC0-Information zu den Moleküldaten als mitgelieferte Dokumentation verfügbar machen. [SiVex-Lizenz](../../../../LICENSE) · [Lizenzgenerator](../../vite.config.ts#L20) · [Herkunftsdokumentation](../../docs/MOLEKUELDATEN.md)
- **Kleine Moleküle, PASS für Identität und Datenerzeugung.** Alle 40 PubChem-CIDs stimmten über den vollständigen InChIKey mit den kuratierten SMILES überein. Mit RDKit 2026.09.3 in einer Scratch-Kopie entstand nach Eigenerzeugung dasselbe Lockfile mit 40 Datei-Hashes. Die Datenprüfung belegt die Identität und die Reproduzierbarkeit der Koordinatenerzeugung auf diesem System. [Katalog](../../src/library/small-molecules.json) · [Generator](../../tools/generate_small_molecules.py) · [PubChem PUG REST](https://pubchem.ncbi.nlm.nih.gov/docs/pug-rest)
- **Gasphasenwerte, P2 · Quellenabweichungen.** Abgeglichen wurden alle acht CCCBDB-Einträge. Wasser, NH₃ sowie die Größenordnungen der zweiatomigen Moleküle stimmen innerhalb der Rundung der dort tabellierten Werte. Die direkt als CCCBDB-Werte bezeichneten CO₂- und SO₂-Modelle weichen gering ab. CO₂ verwendet 116,0 pm gegenüber dort 116,2 pm. SO₂ verwendet 143,08 pm und 119,33° gegenüber 143,2 pm und 119,5°. Das ist für die qualitative Schulgeometrie gering. Quellen und angezeigte Genauigkeit sollten zum jeweils verwendeten Literaturwert passen. [CO₂ in der CCCBDB](https://cccbdb.nist.gov/exp2x.asp?casno=124389&charge=0) · [SO₂ in der CCCBDB](https://cccbdb.nist.gov/exp2x.asp?casno=7446095&charge=0)
- **PDB-Herkunft, PASS für dokumentierte Quellen und Koordinaten.** Alle sieben Dateien stimmen bitgleich mit den in der Herkunftsdokumentation genannten GitHub-Dateien überein, bei den Mol*-Fixtures nach Dekompression. Drei der sieben Katalogdateien sind zum RCSB-Download bitgleich `1AKI`, `1EHZ` und `4HHB`. Vier Dateien `1BNA`, `1CRN`, `1EMA` und `1UBQ` unterscheiden sich byteweise vom aktuellen Download. Der getrennte Gemmi-Abgleich ergab bei allen sieben dieselbe Anzahl und dieselbe sortierte Menge von XYZ-Koordinatentripeln. Metadaten, Assembly-Annotationen und Atomzuordnung waren vom Koordinatenabgleich ausgenommen. [Dokumentierte Herkunft und Hashes](../../docs/MOLEKUELDATEN.md#2-makromoleküle-7) · [RCSB File Downloads](https://www.rcsb.org/docs/programmatic-access/file-download-services)
- **Myoglobin, P1 · HOLD – incomplete.** Katalog und vorhandene Bibliothekstests enthalten kein Myoglobin. `1A6M.cif` war in der Review-Umgebung unverändert von RCSB mit HTTP 200 abrufbar. Der manuelle mmCIF-Import im Browser zeigte 1.584 Atome und die Standardebenen. Die Datei hat SHA-256 `25ae24d2b518a7cb7ef24aeb1eb3fc5c35707ce4e696956d11b8f9fdf9fa7218`. [Testplan](../../docs/TEST_PLAN.md#teststrukturen-vorgabe) · [RCSB 1A6M](https://www.rcsb.org/structure/1A6M)

## UI/UX-Entwurf für die nächste Runde

Die bestehende Oberfläche verwendet eigene Lucide-Symbole, beschriftete Direktaktionen, Vorschaukarten, einen Modellregler und ein schließbares Ebenenwerkzeug. Die Bühne ist groß und NGL bleibt im Renderer-Adapter. Die nächste Iteration kann diese Struktur gezielt auf die Bedienung ab der Mittelstufe und auf gekoppelte Vergleiche ausrichten.

```text
Molekül wählen    Datei öffnen       Einzelansicht | Vergleichen      Präsentation

                                3D-Bühne
                     A · L-Milchsäure     B · D-Milchsäure
                         A bearbeiten | B bearbeiten

                Stäbe ─────── Kugel und Stab ─────── Kalotten
                H-Atome    Zentrieren    Ansicht zurücksetzen    Werkzeuge
```

- **Direkte Arbeit auf der Bühne.** In der Anfangsansicht führen „Molekül wählen“ und „Datei öffnen“ zu den zwei Eingabewegen. Das Auswahlziel A/B ist im Vergleich als beschriftetes, fokussierbares Segment sichtbar. Modelle erhalten dieselben drei Vorschauen, ein stufenloses Eingabeelement und eine lesbare Beschriftung der aktuellen Stufe. Bei Proteinen und Nukleinsäuren erscheinen passende Modellkarten wie Bänder, Rückgrat und Basen. Direkt erreichbare Funktionen erhalten sichtbaren Text und ein Lucide-Symbol.
- **Werkzeuge bei Bedarf.** Ein schließbarer Bereich mit den Reitern „Ebenen“, „Molekül drehen und spiegeln“, „Ansicht“ und „Strukturinfo“ bietet Lehrkräften alle erweiterten Optionen. Auf Telefonen öffnet er als Blatt vom unteren Rand, lässt sich per großer Schaltfläche schließen und hält den fokussierten Bereich sichtbar. Eine Ebene hat Vorschau, deutschen Namen, Sichtbarkeit und ausklappbare Eigenschaften. Voreinstellungen erklären, wenn sie das aktuelle Ebenenset ersetzen.
- **Vergleich und Messen.** Die Kopplung hat verständliche Schalter für Blickrichtung, Maßstab, Bildausschnitt und Darstellung mit Status je Ansicht. Einzelne Strukturtransformationen wirken auf die beschriftete Zielansicht. Die Auswahlkarte zeigt ausgewähltes Atom, Formalladung, bei Bedarf Kette und Instanz und dann reale Messwerte. Für den Einstieg genügt ein einmaliger Hinweis „Ziehen dreht. Tippen wählt ein Atom.“ Eine jederzeit erreichbare Hilfe deckt Gesten und Tastatur ab.
- **Touch und Präsentation.** Primäre und sekundäre Bedienflächen haben mindestens 44 × 44 CSS-Pixel und genügend Abstand zum benachbarten Ziel. Kurze Fenster reservieren Platz für A/B und die Dock-Zeile. Im Präsentationsmodus bleibt eine beschriftete Schaltfläche zum Beenden erreichbar, auch wenn LMS oder Browser Vollbild begrenzen. Tastaturfokus kehrt nach dem Schließen zum Auslöser zurück.
- **Renderbudget.** Eingaben aktualisieren nur betroffene UI-Elemente und NGL-Puffer. Deckkraft, Farbe und Sichtbarkeit lösen keine Geometrieneuberechnung aus. Aufwendige Oberflächen sind eine bewusste Auswahl mit sichtbarer Rückmeldung und abbrechbarer Berechnung. Kameraereignisse verändern die WebGL-Ansicht und werden nicht zur DOM-Neuerstellung der Leisten verwendet.
- **UX-Abnahme.** Lernende sollen ohne Einweisung Wasser laden, eine Darstellungsform wählen, zwei Atome messen, ein Molekül zurücksetzen und zwei Strukturen vergleichen können. Lehrkräfte sollen auf demselben Bildschirm eine transparente Ebene ergänzen, eine Spiegelung rückgängig machen und die Präsentation starten. Diese Beobachtung mit Lernenden und Lehrkräften steht aus.

## Priorisierte Verbesserungsvorschläge

| Priorität | Arbeitsschritt | Abnahme |
| --- | --- | --- |
| P0 | Importgrenzen und Renderer-Übergabe vereinheitlichen. Numerische Koordinaten vollständig prüfen. Fehler beim Rendern transaktional behandeln. | 999, 1.000 und 2.000 Atome gemäß Vertrag. Zusätzliche Bindungsgrenze. Leerfeld in PDB. Bisheriges Modell bleibt bei Abbruch sichtbar. |
| P0 | Instanzbewusstes Picking und starre Transformation der gesamten biologischen Einheit einführen oder betroffene Bedienelemente bis zur Implementierung begrenzen. | Reproduktionsdatei aus W1 mit Abstand 8 Å für gleiche Quellatome. Abstand bleibt bei Rotation und Spiegelung konstant. |
| P1 | Auswahl, automatische Drehung, Grund- und aktuelle Kamera sowie Kopplung beim Laden und Wiederaufbau kohärent halten. | Fälle F1 und F2 mit tatsächlichen NGL-Daten, raschem Schließen von B und Wiederaufbau während einer Auswahl. |
| P1 | SCORM-Schemas und vollständige Lizenztexte beilegen. Myoglobin ergänzen. | Frisches Archiv separat validieren und in der mebis-Testinstanz als neues Fenster starten. Herkunft und Hash des neuen Katalogeintrags nachvollziehbar. |
| P1 | Touch- und Tastaturpfade für alle angebotenen Funktionen schließen. Darstellungsgrenzen und Formalladungen in der Oberfläche erklären. | iPad Safari in Hoch- und Querformat, 320 × 568 CSS-Pixel, kurze LMS-Ansicht, Tastatur ohne Zeiger und Unterrichtsaufgaben aus der UX-Abnahme. |
| P2 | Profiling für ausgewählte Atome und große Oberflächen erweitern, UI-Zustand und Ressourcenverantwortung kapseln, Node-Versionen und Datenquelle präzisieren. | Reproduzierbarer Clean-Build. Profil vom echten Schulgerät mit nachvollziehbarer Zeit- und Speichermessung. |

## Testübersicht

### Reproduzierbare Basisprüfung

Aus dem geprüften Checkout ausführen. `CHROME_PATH` auf eine installierte Chrome-/Chromium-Binärdatei setzen. Für den direkten Dateistart einen Browser ohne organisationsseitige Sperre für `file://` verwenden.

```bash
cd apps/molekuelviewer
npm ci --ignore-scripts
npm run build
npm test
npm run package -- --no-build
CHROME_PATH=/usr/bin/chromium npm run test:e2e
node scripts/serve.mjs dist/molekuelviewer 4175 /schule/chemie/molekuele/
```

Der lokale Startpunkt ist `http://127.0.0.1:4175/schule/chemie/molekuele/`. Für die getrennte Paketprüfung das SCORM-ZIP mit `unzip -tq` prüfen, in ein neues Verzeichnis entpacken und dieses mit einem separaten statischen Server ausliefern. `imsmanifest.xml` gegen die Dateiliste und die XSD-Referenzen prüfen. Die LMS-Attrappe in [package.spec.ts](../../tests/e2e/package.spec.ts) liefert einen reproduzierbaren Test für API-Aufrufe, iframe und Netzwerkanfragen.

### Automatisierung und unabhängige Stichproben

| Prüffeld | Ergebnis und Nachweis |
| --- | --- |
| Build und Unit-Tests | **PASS.** TypeScript und Vite erfolgreich, 93 von 93 Vitest-Tests. Reproduzierbare Web- und SCORM-ZIPs unter Node 24.22.3 und 22.23.5. |
| Chromium Desktop und iPad-Emulation | **Erstlauf: 41 bestanden, 2 fehlgeschlagen, 3 erwartungsgemäß übersprungen.** Desktop 37 bestanden, 2 fehlgeschlagen, 2 übersprungen. iPad-Emulation 4 bestanden, 1 übersprungen. Die zwei Foto-Läufe waren im Erstlauf deaktiviert und bestanden separat. Der Touch-Test ist im Desktop-Projekt übersprungen und im iPad-Projekt bestanden. Testumgebung Chromium 156.0.8078.79, Playwright 1.65.2 und SwiftShader. Der erste Dateistart wurde von der Richtlinie des Systembrowsers blockiert. Der Test für Starten/Stoppen der Rotation blieb in seinem festen 800-ms-Fenster ohne beobachtete Änderung. Beide Originaltests bestanden in der gezielten Wiederholung mit Chrome for Testing 159.0.8154.6. Der Rotationstest bestand außerdem in einer separaten Wiederholung mit demselben Chromium 156. F1 behandelt den Molekülwechsel mit laufender Rotation. |
| Fachmodell und kleinmolekulare UI | **PASS im geprüften Bereich.** Kataloggeometrien, kalibrierte Kalottenradien, stetiger Modellregler, Ethen/Ethin/CO₂, Aromatenumschaltung, Originalkoordinaten, Rotations-/Spiegelmatrizen und Messung an Wasser. **HOLD – failed** für Formalladungsanzeige, Aromaten-Deckkraft und Messung/Transformation der biologischen Einheit. |
| Bedienung und Ebenen | **PASS in den ausgeführten Szenarien.** Direktaktionen, Hilfe, Präsentation, Katalog, Ebenen anlegen/einfärben/ausblenden/löschen, Projektionswahl, Standardansichten, Achsen, H und Liganden. Zusätzlich alle drei Oberflächentypen mit NGL-Puffern, Farbfeld, PNG mit Alphakanal sowie PNG mit verdoppelter Breite geprüft. **HOLD – failed** für Zustandsfehler in F1 und globale bzw. wechselweise Kopplung in F2. |
| Import | **PASS für normale Dateien.** SDF, MOL, MOL2, XYZ, PDB, mmCIF und gzip, 47 Katalogdateien, synthetisches Drag-and-drop und mehrfaches schnelles Laden. **HOLD – failed** für Grenzwert 1.000, leeres PDB-Koordinatenfeld und abgebrochenen V3000-Block. RCSB-Myoglobin 1A6M separat erfolgreich importiert, im Katalog **HOLD – incomplete**. |
| Split und WebGL | **PASS** für separate Modelle, Ebenen, Transformationen, Kamerasynchronisation ohne Rückkopplung, 25 reguläre Split-Wechsel, 30 Molekülwechsel und Wiederherstellung gespiegelter Koordinaten nach ausgelöstem Kontextverlust. **HOLD – failed** für Wiederherstellung der Hervorhebung, Kopplungsdetails und Fehlermeldung bei raschem Öffnen und Schließen. |
| Touch und Layout | **PASS** für Ziehen, Spreizen und Antippen im Chromium-iPad-Projekt. **HOLD – failed** für 320 × 568 CSS-Pixel, Überdeckung im Split und die 44-px-Vorgabe. Ergänzend 390 × 844, 844 × 390 und 768 × 1024 geprüft. Beide optionalen Bildschirmfoto-Läufe wurden mit `SHOT_DIR` in einem temporären Verzeichnis ausgeführt. |
| Weitere Browser unter Linux | **PASS im Smoke-Test.** Chrome for Testing 159.0.8154.6, Edge 158.0.4370.61, Firefox 159.0 mit Xvfb und Software-WebGL und Playwright-WebKit 27.2 mit Xvfb. Jeweils HTTP-Web-Build, separat entpacktes SCORM-ZIP und Web-ZIP unter `file://`, mit Katalogstart, berechneter Oberfläche und **Geteilt**. Diese Stichproben decken die genannten Aktionen ab. |
| Netzwerk und Hosting | **PASS** für geprüfte Sitzungen ohne externe Verbindungen, zwei unabhängige statische Server, tiefe Unterpfade einschließlich Leerzeichen und gleich-originiges iframe. |
| Archiv und LMS | **PASS** für ZIP-Integrität, Manifestaufbau, Dateigleichheit, Start und LMS-API-Attrappe. **HOLD – incomplete** für mitzuliefernde XSD-Dateien und SiVex-Lizenz-/ColorBrewer-Hinweise. |
| Moleküldaten und Herkunft | **PASS** für RDKit-Regeneration und Prüfsummen, 40 PubChem-Identitätsverweise, sieben dokumentierte GitHub-Dateiquellen und sieben RCSB-Koordinatensätze. **P2** für die Quellenpräzisierung CO₂ und SO₂. |
| Geräte- und Freigabeprüfung | **HOLD – unverified.** Safari auf realem macOS/iPadOS, echtes Schul-iPad und GPU-Speicher, Windows-Installation von Edge/Firefox, echtes Ziehen aus Finder/Explorer, mebis-Import im Kurs und Unterrichtstest mit Lernenden und Lehrkräften. Linux-WebKit deckt die Browser-Engine ab. Chromium-Touch verwendet emulierte Touch-Eingaben. |

### Leistungs- und Speicherwerte

Beide Läufe nutzten Chromium 156 auf Debian 13 mit SwiftShader. Die Cloud war auf ungefähr zwei CPU-Kerne begrenzt. Im Erstlauf liefen zeitweise weitere Browserprüfungen. Der gezielte Zweitlauf mit vier Performance-Tests und dem Rotationstest bestand 5 von 5 Tests ohne weitere parallel gestartete Prüfbrowser. `Bilder/s` folgt hier der rAF-Messung der vorhandenen Suite. Der Heap erfasst in Chromium nach erzwungener Garbage Collection den JavaScript-Anteil. [Messverfahren](../../tests/e2e/performance.spec.ts) · [Ressourcen-Tests](../../tests/e2e/viewer.spec.ts#L345)

| Szenario | Erstlauf | Gezielte Wiederholung |
| --- | --- | --- |
| Coffein drehen | 15,4 rAF/s | 15,8 rAF/s |
| Coffein-Modellregler | synchroner Aufruf Median 0,50 ms und Maximum 30,50 ms | 0,50 ms und 11,90 ms |
| Hämoglobin-Modellregler mit Atommodell | synchroner Aufruf Median 3,7 ms und Maximum 91,4 ms. Median bis zum übernächsten rAF 534,3 ms | 3,5 ms und 32,0 ms. Bis zum übernächsten rAF 499,5 ms |
| Hämoglobin öffnen | 3,051 s einschließlich Seitenstart, bis NGL-Struktur und Bedienelemente bereit waren | 3,725 s |
| Hämoglobin Bänder und Liganden beim Drehen | 2,3 rAF/s | 3,3 rAF/s |
| Hämoglobin-Oberfläche berechnen | 5,982 s ab Klick bis zu NGL-Oberflächenpuffern | 5,658 s |
| Hämoglobin Bänder, Oberfläche und Liganden beim Drehen | 1,5 rAF/s | 0,9 rAF/s |
| Split Hämoglobin und Lysozym beim gekoppelten Drehen | 2,2 rAF/s und JS-Heap 16,1 → 20,0 MB | 0,9 rAF/s und 16,0 → 19,9 MB |
| 25 Split-Wechsel mit Hämoglobin | JS-Heap 16,1 → 18,7 MB. 27 erzeugte Kontexte einschließlich Startprüfung, am Ende ein aktiver Ansichtskontext | im Erstlauf geprüft |
| 30 Molekülwechsel | JS-Heap 6,4 → 13,1 MB. Höchstens zwei Komponenten im Endzustand und ein aktiver Kontext | im Erstlauf geprüft |
| Acht rasche Split-Öffnungs-/Schließpaare | Zehn erzeugte Kontexte, neun verloren und ein Canvas im Endzustand. Sichtbare Fehlermeldung wie F2 | zusätzlicher Interaktionstest |
