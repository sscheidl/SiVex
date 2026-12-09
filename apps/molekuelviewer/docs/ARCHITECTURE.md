# Architektur des Molekülbetrachters

## Schichten

```text
src/
  core/                  Molecular Core – ohne DOM, ohne NGL (in Node testbar)
    molecule.ts            Datenmodell; Originale werden eingefroren
    elements.ts            Elementdaten: vdW-Radien (Bondi), Kovalenzradien (Cordero), deutsche Namen
    formats/               Parser: sdf.ts (MOL/SDF V2000/V3000), mol2.ts, xyz.ts, macro.ts (PDB/mmCIF-Prüfung)
    perception.ts          Bindungen aus Abständen (XYZ), Ringe, Aromaten, Kekulisierung
    import.ts              Pipeline: Bytes → gzip → Binärprüfung → Format → Parser → Molekül
    transform.ts           Strukturtransformationen (Drehung, Spiegelung) mit Rückgängig
    geometry.ts            Abstand, Winkel, Torsion, Händigkeit, RMSD, Hauptachsen
    sdf-writer.ts          Molfile für die Engine (gleiche Atomreihenfolge wie im Core)
  renderer/
    types.ts               Renderer-Schnittstelle (MoleculeRenderer)
    blend.ts               Modellüberblendung Stab ↔ Kugel-Stab ↔ Kalotte (reine Funktionen)
    ngl/ngl-renderer.ts    einzige Implementierung; einziger Ort mit NGL-Importen
  library/                 Katalog (Metadaten) und Datenlader
  ui/                      Oberfläche: app.ts (Leisten, Werkzeuge, Dialoge), pane.ts (eine Ansicht), presets.ts, previews.ts, icons.ts, dom.ts
  scorm/scorm.ts           SCORM-1.2-Anmeldung ohne Datenübertragung
  main.ts                  Start, WebGL-Prüfung
public/molecules/          Moleküldateien (Originale)
tools/                     Erzeugung der kleinen Moleküle (RDKit) und Lockfile
scripts/                   package.mjs (Web-ZIP, SCORM-ZIP, Prüfsummen), serve.mjs (Testserver)
tests/unit, tests/e2e      Vitest bzw. Playwright
```

Abhängigkeiten zeigen nur nach unten: `ui → renderer/types, core, library`; `renderer/ngl → core`; `core → nichts`. Der Core lässt sich ohne Oberfläche in spätere Apps übernehmen (z. B. VSEPR-Trainer), der NGL-Adapter ist austauschbar.

## Datenfluss

**Kleine Moleküle** (SDF, MOL, MOL2, XYZ):

1. Der Core liest die Datei, erkennt Ringe und Aromaten, kekulisiert und friert das Molekül ein.
2. Der Adapter erzeugt daraus ein normiertes Molfile und übergibt es NGL. Dabei bleibt die Atomreihenfolge gleich, und aromatische Bindungen werden je nach Darstellungswunsch als Grenzformel oder als Einfachbindungen geschrieben.
3. Deshalb entsprechen sich Atomindizes in Core, NGL und Auswahl eins zu eins.

**Makromoleküle** (PDB, mmCIF):

1. Der Core prüft die Datei und fasst sie zusammen: Polymertyp, Ketten, Liganden, H-Atome, biologische Einheit.
2. Topologie, Bindungen aus Residuen-Vorlagen und Sekundärstruktur übernimmt NGL aus dem unveränderten Dateitext.
3. Die Originalkoordinaten kopiert der Adapter nach dem Laden aus NGLs Atomspeicher.

**Strukturtransformation:** `TransformStack` berechnet aus den Originalkoordinaten und der Operationsfolge ein neues Koordinatenfeld (Bezugspunkt: Schwerpunkt der Originale). Der Adapter übergibt es mit `structure.updatePosition()`. Die Kamera bleibt dabei unberührt. Rückgängig rechnet stets vom Original aus, es sammeln sich also keine Rundungsfehler an.

**Kamera:** NGL-Viewer (rotationGroup, translationGroup, cameraDistance). Die Kopplung zweier Ansichten liest den Zustand der Quelle und setzt ihn in der Zielansicht mit `changed(skipSignal = true)`. Dadurch löst die Zielansicht kein eigenes Ereignis aus, und es entsteht keine Schleife. Drehung wird absolut übernommen, Verschiebung und Zoom relativ zur jeweiligen Grundansicht, damit Moleküle unterschiedlicher Größe im Bild bleiben. Der Versatz wird dabei mit dem Verhältnis der Grundansichts-Abstände skaliert: Eine Verschiebung um ein Viertel der Bildbreite bleibt in beiden Ansichten ein Viertel. Nur Laden und „Ansicht zurücksetzen“ legen die Grundansicht fest; „Zentrieren“ ändert sie nicht. Nach Größenänderungen (Fenster, Wechsel Einzelansicht/Vergleichen) bestimmt `rebaseHome()` die Grundansicht für die neue Bildgröße neu, ohne den sichtbaren Blick zu ändern; Kamerasignale sind dabei stummgeschaltet. Beim Aktivieren des Vergleichs startet B in seiner eigenen Grundansicht und übernimmt anschließend über dieselbe Kopplungslogik nur die gekoppelten Anteile von A.

**Startausrichtung:** Kamera so gedreht, dass die längste Ausdehnung des Moleküls waagerecht und die zweitlängste senkrecht liegt (Hauptachsen der Atomverteilung). Benzol erscheint so von vorn, DNA von der Seite. „Zurücksetzen“ kehrt dorthin zurück; die Standardansichten beziehen sich dagegen auf die Achsen der Datei.

## Modellüberblendung

Eine Ebene „Atommodell“ besteht aus zwei NGL-Darstellungen: Stäbe (`licorice`, konstanter Radius, Mehrfachbindungen `symmetric`) und Kugeln (`spacefill`, `radiusType: data` mit den vdW-Radien des Cores). Der Regler setzt nur `radiusSize` und `radiusScale`. NGL aktualisiert dafür einen Puffer, ohne Geometrie neu zu erzeugen. Unveränderte Werte setzt der Adapter nicht erneut.

| t | Kugelfaktor auf r(vdW) | Stabradius |
| --- | --- | --- |
| 0 (Stab) | 0,045 – Kugeln liegen bis 3,77 Å vdW-Radius im Stab verborgen (alle Elemente; Fr 3,48 Å) | 0,17 Å |
| 1 (Kugel-Stab) | 0,28 | 0,11 Å |
| 2 (Kalotte) | 1,00 – unskalierte vdW-Radien | 0,11 Å (im Inneren) |

Zwischenwerte werden linear interpoliert. Der Verlauf ist stetig und monoton (Unit-Test).

## Ressourcen

- Die zweite Ansicht erzeugt erst beim Aktivieren eine eigene NGL-Stage.
- Beim Schließen läuft folgende Freigabe:
  1. `removeAllComponents()`
  2. `stage.dispose()`
  3. `renderer.forceContextLoss()`, damit der WebGL-Kontext sofort frei wird – Safari erlaubt nur wenige gleichzeitige Kontexte
  4. DOM leeren, Ereignisbehandler lösen
- Bei einem WebGL-Kontextverlust zeigt die Ansicht einen Hinweis. Der Knopf „Darstellung neu aufbauen“ erzeugt den Renderer neu und stellt Molekül, Ebenen, Transformation und Kamera wieder her.
- Neues Laden in einer Ansicht entfernt zuerst die alte Struktur und ihre Formen. Überholte Ladevorgänge werden verworfen: Es gewinnt der zuletzt gewählte.

## Auslieferung

- **Build:** Vite mit `base: './'` erzeugt ein klassisches Skript (IIFE, `defer`) statt eines ES-Moduls, weil Browser Module unter `file://` blockieren. CSS und JavaScript liegen in `assets/`.
- **Moleküldaten:** Sie werden als Datenskripte `molecules/<datei>.js` ausgeliefert und per `<script>` geladen, nicht per `fetch`. So läuft dieselbe Version auf dem Webserver (auch in Unterverzeichnissen), im iframe, im SCORM-Paket und lokal per Doppelklick. Die Originaldateien liegen zum Nachvollziehen daneben.
- **Paketierung:** `scripts/package.mjs` schreibt ZIPs mit eigenem Schreiber, festen Zeitstempeln und sortierten Einträgen. Wiederholte Builds ergeben bitgleiche Pakete; das ist geprüft.
- **Content-Security-Policy:** `default-src 'self'`, Skripte nur aus dem Paket und `blob:` (NGL-Worker), `connect-src 'self' blob: data:`. Externe Verbindungen sind damit auch technisch ausgeschlossen.

## Eingriffe in NGL-Verhalten (ohne NGL zu ändern)

| Eingriff | Grund |
| --- | --- |
| Mausaktionen Strg+Umschalt+Ziehen entfernt | NGL würde sonst die Komponente (Struktur) per Maus verschieben bzw. drehen – das verwischt Kamera und Strukturtransformation |
| Klick-Aktionen (zentrieren, messen, Tooltip) und NGL-Tastenkürzel entfernt | eigene Auswahl und Messung; Tastenkürzel der App |
| Tippen-Erkennung über Pointer-Events | NGL 2.5.0 erzeugt bei Touch kein Klick-Signal und unterdrückt die Ersatz-Mausereignisse |
| Pixeldichte begrenzt (Standard ≤ 2, Präsentation ≤ 3) | Leistung auf hochauflösenden Telefonen; NGL setzt sonst immer `devicePixelRatio` |
| `forceContextLoss()` beim Schließen | sofortige Freigabe des WebGL-Kontexts |
| Treffer auf Bindungsstab → näheres Atom | Antippen soll auch bei verdeckten Atommittelpunkten ein Atom wählen |
