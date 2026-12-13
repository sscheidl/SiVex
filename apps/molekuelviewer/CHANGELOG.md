# Änderungen

## 0.1.2 – 13.12.2026 (prototype)

**Moleküldaten**
- Myoglobin ergänzt (PDB 1A6M, Oxy-Form, 1,0 Å): eine Kette, Häm mit gebundenem O₂. Der Katalog hat jetzt 48 Strukturen.
- 1BNA, 1CRN, 1EMA und 1UBQ durch die aktuellen Fassungen von files.rcsb.org ersetzt. Die Koordinaten sind unverändert.

**Darstellung**
- Die Grundansicht passt das Molekül zwischen Kopfleiste und Dock ein; vorher verdeckte das Dock z. B. den unteren Rand von Myoglobin. Das gilt auch beim Vergleichen, nach Größenänderungen und im Präsentationsmodus. Ein selbst gewählter Ausschnitt bleibt erhalten. Im exportierten Bild liegt das Molekül in der Bildmitte.
- „Liganden“ zeigt beim GFP jetzt den Chromophor. Er gehört zur Kette und fehlte deshalb bisher.

**Rückmeldung der Lehrkraft zu 0.1.1**
- Test in Firefox, Edge und auf dem iPad positiv.
- Kugel-Stab-Proportionen und Farbschema bestätigt. Ein Knopf „B = Spiegelbild von A“ ist vorerst nicht gewünscht. Der Kreis als Voreinstellung für Aromaten wird noch erprobt.

**Entwicklung**
- `.gitattributes`: Dateien werden auch unter Windows mit LF ausgecheckt; sonst stimmen die Prüfsummen der Moleküldateien nicht.

## 0.1.1 – 09.12.2026 (prototype)

Korrekturen nach der Codex-Review von 0.1.0 ([Bericht](docs/reviews/2026-12-09-codex-review-0.1.0.md)). Entscheidungen der Lehrkraft: biologische Einheit sperren, Projektion global, UI-Vorschlag gleich umsetzen.

**Fehler (P0)**
- Kleine Moleküle mit mehr als 999 Atomen oder Bindungen leerten die Ansicht. Der Adapter schreibt jetzt V3000, wenn V2000 nicht reicht. Laden ist außerdem transaktional: Erst wenn NGL das neue Molekül vollständig und mit gültigen Koordinaten gelesen hat, wird das alte ersetzt.
- PDB-Datei mit leerem Koordinatenfeld (bzw. mmCIF mit `?`/`.`) wurde als 0 gelesen. Jetzt verständliche Fehlermeldung, das bisherige Molekül bleibt.

**Wissenschaft und Daten**
- Biologische Einheit: Auswahl, Messen sowie Drehen und Spiegeln sind gesperrt, mit Erklärung. Beim Umschalten werden Strukturbewegungen zurückgenommen (mit Hinweis).
- Formalladungen erscheinen in der Auswahlkarte (z. B. „O⁻ … Formalladung −1“).
- CO₂ (116,2 pm) und SO₂ (143,2 pm, 119,5°) auf die CCCBDB-Werte gesetzt.
- V3000-Leser prüft COUNTS, Blockenden, Atomnummern, Koordinaten, Ladungen und Bindungstypen.
- Stabmodell verbirgt jetzt auch die Kugeln sehr großer Atome (Faktor 0,045).
- Spiegelungen: Beschriftung „durch die Molekülmitte“.

**Bedienung**
- „Einzelansicht | Vergleichen“; Kopplung „Blickrichtung, Maßstab, Bildausschnitt, Darstellung“; Reiter „Ebenen, Drehen & Spiegeln, Ansicht, Strukturinfo“; „Ansicht zurücksetzen“.
- Im Vergleichsmodus wählt „Bearbeiten A | B“ im Dock die bearbeitete Ansicht (ersetzt den Knopf im Etikett).
- Projektion, Qualität und Hell/Dunkel gelten bewusst für beide Ansichten und sind so beschriftet.
- Alle Bedienelemente mindestens 44 × 44 px; Layout für 320 × 568 px.
- Pfeiltasten in Auswahlgruppen und Reitern; Fokus kehrt nach Dialogen und Werkzeugbereich zurück.
- Einmaliger Einstiegshinweis „Ziehen dreht. Zwei Finger zoomen. Tippen wählt ein Atom.“
- Schnellwahl weist darauf hin, dass sie die Ebenen ersetzt.

**Geteilte Ansicht**
- B startet in seiner eigenen Grundansicht und übernimmt nur die gekoppelten Anteile von A; schnelles Ein-/Ausschalten ist abgesichert.
- Gekoppelte Verschiebung wird mit der Molekülgröße skaliert. „Zentrieren“ verändert die Grundansicht nicht mehr. Grundansichten passen sich Größenänderungen an.
- Liganden-Schalter setzt bei Kopplung beide Ansichten auf denselben Zustand.
- Auto-Drehung endet beim Laden; Auswahl und Drehung überstehen den Wiederaufbau.

**Tests:** 106 Unit-Tests, 59 Browser-Tests (Chromium Desktop und iPad-Emulation).

**Auslieferung**
- SCORM-Paket enthält die referenzierten XSD-Schemata; der Pakettest validiert das Manifest mit `xmllint`.
- `LIZENZEN.txt` enthält den vollständigen SiVex-MIT-Text und den ColorBrewer-Hinweis aus chroma.js; `MOLEKUELDATEN.md` liegt im Paket.
- SCORM: keine Abmeldung, wenn die Seite in den Back-Forward-Cache geht.
- Testzugriff `window.sivexViewer` nur noch mit `?test=1`. Globale Ereignisbehandler werden beim Beenden entfernt.
- `engines.node` auf `^20.19.0 || >=22.12.0` (Vorgabe von Vite 8).

## 0.1.0 – 09.12.2026 (prototype)

Erste Fassung des Molekülbetrachters.

- Molecular Core in TypeScript (ohne DOM und NGL):
  - Import für SDF/MOL (V2000/V3000), MOL2, XYZ, PDB, mmCIF, gzip
  - Aromaten und Kekulisierung
  - Struktur­transformationen mit Rückgängig
  - Geometrie (Abstand, Winkel, Händigkeit, RMSD, Hauptachsen)
- NGL-2.5.0-Adapter hinter einer eigenen Renderer-Schnittstelle:
  - stufenlose Modellüberblendung, Ebenen, Kamerakopplung
  - Tipp-Erkennung für Touch
  - Freigabe der WebGL-Kontexte, Wiederaufbau nach Kontextverlust
- Eigenständige Oberfläche: Dock, Molekülauswahl mit Suche, Werkzeugbereich (Ebenen, Bewegen, Ansicht, Info), geteilte Ansicht, Präsentationsmodus, Hell/Dunkel, Bildexport
- Katalog mit 47 Strukturen und Herkunftsnachweis
- Auslieferung als Web-ZIP und SCORM-1.2-Paket, reproduzierbar; läuft auch per Doppelklick
- 93 Unit-Tests, 43 Browser-Tests (Chromium Desktop und iPad-Emulation)
