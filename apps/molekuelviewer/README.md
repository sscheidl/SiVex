# Molekülbetrachter (SiVex Molecular Viewer)

Universeller 3D-Molekülbetrachter für den Chemieunterricht – offline im Browser, ohne Konto, auf dem Webserver, per Doppelklick oder als Lernpaket in mebis.

**Stand:** 0.1.2 · `prototype` · Firefox, Edge und iPad von der Lehrkraft geprüft (0.1.1); mebis-Import und Abschluss der fachlichen Prüfung stehen aus ([Testbericht](docs/TESTBERICHT.md))

![Benzol im Kugel-Stab-Modell](docs/screenshots/01-benzol-kugel-stab.png)

## Was er kann

- **Modelle:** Stab-, Kugel-Stab- und Kalottenmodell mit stufenlosem Regler. Die Kalotten haben echte Van-der-Waals-Radien; Mehrfachbindungen werden als Doppel- und Dreifachstäbe gezeichnet. Aromaten erscheinen wahlweise als Ring mit Kreis oder als Grenzformel.
- **Proteine und Nukleinsäuren:** Bänder, Rückgrat, Oberflächen, Liganden (z. B. Häm). Färbung nach Element, Kette, Sekundärstruktur oder Regenbogen.
- **Ebenen:** mehrere Darstellungen übereinander, z. B. Bänder mit durchsichtiger Oberfläche.
- **Drehen & Spiegeln:** Das Molekül selbst um x, y, z drehen und an XY, XZ oder YZ spiegeln – das Spiegelbild ist das Enantiomer. Alles lässt sich zurücknehmen. Das Drehen mit Maus oder Finger ändert dagegen nur die Blickrichtung.
- **Vergleichen:** zwei Moleküle nebeneinander (z. B. L- und D-Milchsäure). Blickrichtung, Maßstab, Bildausschnitt und Darstellung lassen sich koppeln; „Bearbeiten A | B“ wählt die Ansicht, auf die Dock und Werkzeuge wirken.
- **Messen:** Atome antippen – Abstand in pm und Winkel.
- **Eigene Dateien:** SDF, MOL, MOL2, XYZ, PDB, mmCIF (auch gepackt `.gz`). Die Dateien werden nur im Browser geöffnet, nichts wird hochgeladen.
- **Katalog:** 48 Strukturen aus anorganischer und organischer Chemie, Stereochemie und Biochemie, mit Herkunftsangaben ([Moleküldaten](docs/MOLEKUELDATEN.md)).
- **Weiteres:** Präsentationsmodus, Hell/Dunkel, PNG-Bild, Tastaturkürzel (Hilfe: `?`).

## Einsatz

1. **mebis:** `release/molekuelviewer-0.1.2-scorm12.zip` als „Lernpaket (SCORM)“ hochladen, Darstellung „Neues Fenster“ ([mebis-Hinweise](../../docs/MEBIS.md)). Es werden keine Daten an mebis übertragen.
2. **Webserver:** `release/molekuelviewer-0.1.2-web.zip` entpacken, Ordner beliebig ablegen (auch Unterverzeichnis).
3. **Lokal:** Web-ZIP entpacken, `molekuelviewer/index.html` doppelklicken.

Direktaufruf eines Katalogmoleküls: `index.html?molekuel=l-milchsaeure` (Kennungen siehe `src/library/`).

## Entwicklung

```bash
npm ci --ignore-scripts
npm run dev          # Entwicklungsserver http://127.0.0.1:5175
npm run build        # Typprüfung und Build nach dist/molekuelviewer
npm test             # Unit-Tests
npm run package      # Build + release/*.zip + SHA256SUMS.txt (reproduzierbar)
npm run test:e2e     # Browser-Tests (CHROME_PATH setzen oder npx playwright install)
npm run molecules    # kleine Moleküle neu erzeugen (Python + RDKit)
```

Dokumentation: [Anforderungen](docs/SPECIFICATION.md) · [Architektur](docs/ARCHITECTURE.md) · [Wissenschaftliche Standards](docs/SCIENTIFIC_STANDARDS.md) · [Teststrategie](docs/TEST_PLAN.md) · [Testbericht](docs/TESTBERICHT.md) · [Moleküldaten](docs/MOLEKUELDATEN.md) · [Lizenzen](docs/LIZENZEN.md) · [Übergabe](HANDOVER.md)

## Embed Edition für Schulwebseiten

Der statische Hämoglobin-Viewer hat einen eigenen Build und ein separates Web-ZIP. [Build, lokales Profil und Joomla-Einbindung](embed/README.md)
