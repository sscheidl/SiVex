# Testbericht – SiVex Molecular Viewer Embed 0.1.2

16.12.2026 · Debian 13, Node.js 24.22.3, Playwright 1.65.2, Chromium 156 mit Software-WebGL (SwiftShader). Die Tests verwenden das entpackte Release-ZIP. Für den Tablet-Test emuliert Chromium ein iPad im Querformat und sendet Touch-Ereignisse mit einem und zwei Fingern.

| ID | Status | Nachweis |
| --- | --- | --- |
| E01 | PASS | Eigenständiger Start unter `/schule/chemie/modelle/viewer/` und im iframe der Musterseite mit dem unverändert aus der Paket-README übernommenen HTML. Das Widget ließ sich auch unter `file://` mit Playwright Chrome Headless Shell öffnen und umschalten. |
| E02 | PASS | Originaldatei mit 4.997 Atomeinträgen und Archiv-Prüfsumme verifiziert. Die biologische Einheit 1 ist das vollständige α₂β₂-Tetramer unter der Identitätsoperation. Der Browser-Farbpuffer zeigt vier Kettenfarben. In beiden für die Anzeige verwendeten NGL-Selektionen sind die vier Hämgruppen mit je 43 Atomen enthalten. Die Ligandenselektion für Bänder enthält 172 Atome, die Kugel-Stab-Selektion ohne Wasser 4.542. [Herkunft und Darstellung](../embed/MOLEKUELDATEN.md) |
| E03 | PASS | Dreimaliger Wechsel zeichnet Bänder und Atome tatsächlich verschieden. Nach Rückkehr zu Bändern stimmt die gerenderte Kameraansicht mit der Ansicht vor dem Wechsel überein. Chromium registriert insgesamt einen erfolgreichen WebGL-Kontext pro Instanz. |
| E04 | PASS | Der gerenderte Bildinhalt ändert sich bei Mauszug, Mausrad und laufender Drehung. Reset stellt die Startansicht wieder her. Rotation stoppt beim Ausschalten und außerhalb des sichtbaren iframe-Bereichs, setzt entsprechend dem Schalter fort und startet bei reduzierter Bewegung ausgeschaltet. |
| E05 | PASS (automatisiert) | iframe bei 320, 500 und 800 px ohne interne Scrollbalken oder abgeschnittene Bedienelemente. Touch-Ziele ≥ 44 × 44 CSS-px, sichtbarer Tastaturfokus, Schalter und Radiogruppe per Tastatur, Ziehen und Pinch per Chromium-iPad-Emulation. |
| E06 | PASS | Alle protokollierten Browserrequests bleiben beim lokalen Testhost. Das Widget funktioniert beim Laden und Bedienen mit blockierten Fremdrequests. Die 1A3N-Datendatei wird einmal geladen. |
| E07 | PASS | Isolierter Testhost ohne Cookies und ohne Einträge in localStorage, sessionStorage, IndexedDB und Cache Storage. Request-Logging und Build enthalten keine aktiven Tracking- oder LMS-Aufrufe. |
| E08 | PASS | Fehlendes WebGL, fehlende und beschädigte Strukturdatei sowie erzwungener Kontextverlust zeigen deutsche Hinweise. Entfernen des Widgets gibt den WebGL-Kontext frei. |
| E09 | HOLD – unverified | Chromium Desktop, iPad-Emulation und WebKit 27.2 unter Linux bestanden. Firefox 159 öffnete das Widget, konnte mit den verfügbaren Treibern aber keinen WebGL-Kontext erzeugen. Der Hinweis für fehlendes WebGL war sichtbar. Edge als eigener Browser und Safari auf einem realen iPad bleiben offen. |
| E10 | PASS | Full-Edition-Typprüfung und Build sowie Web-/SCORM-Paketierung erfolgreich. 107 Unit-Tests (106 Bestandstests und ein 1A3N-Test). Im Full-Edition-Browserlauf 65 Tests bestanden. Den zunächst durch die Browserrichtlinie blockierten `file://`-Test mit Playwright Chrome Headless Shell erfolgreich wiederholt. Den zunächst mangels `xmllint` übersprungenen XSD-Test mit lokal bereitgestelltem `xmllint` erfolgreich ausgeführt. Damit sind 67 Full-Edition-Browsertests bestanden, drei optionale oder projektspezifische Fälle übersprungen. |
| E11 | PASS | Acht Dateien im Web-ZIP, darunter das unveränderte mmCIF-Original, lokale Datenskripte, Lizenzen und Deployment-Hinweise. Zwei Builds haben dieselbe ZIP-Prüfsumme erzeugt. Produktionsbundle und Browserlauf ohne Diagnoseoberfläche. [SHA-256](../release/embed/SHA256SUMS.txt) |

## Ausgeführte Befehle

```bash
npm ci --ignore-scripts
npm run build:embed
npm run package:embed -- --no-build
npm run package:embed
(cd release/embed && sha256sum -c SHA256SUMS.txt)
CHROME_PATH=/usr/bin/chromium EMBED_SCREENSHOTS=1 npm run test:e2e:embed
PW_ALL_BROWSERS=1 npm run test:e2e:embed -- --project webkit
npm run build
npm test
npm run package -- --no-build
CHROME_PATH=/usr/bin/chromium npm run test:e2e
CHROME_PATH=/pfad/zu/chrome-headless-shell npm run test:e2e -- --project chromium-desktop --grep 'entpacktes Web-ZIP'
CHROME_PATH=/usr/bin/chromium npm run test:e2e -- --project chromium-desktop --grep 'XSD-Prüfung'
```

Der Chromium-Lauf umfasst 15 bestandene Browserfälle inklusive Screenshot-Erzeugung. WebKit hat 12 Fälle bestanden. Screenshot-Erzeugung und erzwungener Kontextverlust liefen dort entsprechend der Testkonfiguration nicht mit. Mit NGL 2.5.0 wurden zusätzlich die Häm-Atomzahlen der beiden Selektionen direkt aus dem eingelesenen mmCIF ausgezählt. Die [vier Bildschirmfotos](screenshots/embed/) zeigen die Ausgabe mit ausgeschalteter Rotation bei 800 und 320 px.

## Nachtrag: Fensterecken (Windows 11, Edge 159)

Die einbettende Seite ist jetzt außerhalb der runden Rahmenecken zu sehen. Vorher lag dort der weiße Hintergrund des iframe-Dokuments. Ein neuer Browsertest prüft die vier Eckpixel vor einer farbigen Musterseite. Er scheitert mit dem vorherigen ZIP und besteht mit dem neuen.

Der vollständige Embed-Lauf mit dem installierten Edge hat 16 Fälle bestanden, einschließlich Screenshot-Erzeugung und iPad-Emulation. Die vier Eckpixel stimmen auch in Firefox 159 unter Windows, wo das Widget mit WebGL lädt. Die Bildschirmfotos in diesem Ordner stammen aus dem ersten Lauf. Offen bleibt Safari auf einem realen iPad.

## Ausstehende Freigabe

Der Webmaster oder die Lehrkraft prüft auf einem realen iPad, ob Drehen, Pinch und das Scrollen der Joomla-Seite um den iframe mit Safari wie vorgesehen funktionieren. Die finale Einbettung auf dem EMG-Webserver und die fachliche Freigabe sind offen. Die Embed Edition benötigt entsprechend dem Auftrag keinen SCORM-Build. Der Full-Edition-SCORM-Build und die SCORM-Schnittstelle wurden lokal geprüft. Ein mebis-Import gehört weiterhin zur offenen Full-Edition-Freigabe.
