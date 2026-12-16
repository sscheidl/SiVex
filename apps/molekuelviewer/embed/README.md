# SiVex Molecular Viewer – Embed Edition

Statischer 3D-Viewer für menschliches Hämoglobin (PDB 1A3N). Die Rotation startet automatisch, außer bei der Systemeinstellung für reduzierte Bewegung. Modelle, Programm und Lizenztexte liegen im Web-ZIP.

## Bauen und prüfen

Die Befehle im Anwendungsverzeichnis `apps/molekuelviewer` ausführen.

```bash
npm ci --ignore-scripts
npm run build:embed
npm run package:embed -- --no-build
npm run test:e2e:embed
```

Für die Browserprüfung werden `unzip` und Playwright-Chromium benötigt. Chromium mit `npx playwright install chromium` installieren oder ein vorhandenes Chromium über `CHROME_PATH` auswählen.

Der Build liegt unter `dist/molecular-viewer-embed/`. `npm run package:embed` führt den Build bei Bedarf selbst aus. In `release/embed/` liegen das versionierte Web-ZIP (Versionsnummer aus `package.json`) und `SHA256SUMS.txt`. Vor dem Entpacken kann der Webmaster dort `sha256sum -c SHA256SUMS.txt` ausführen.

`embed/index.html` ist der eigene HTML-Einstieg. `src/embed/` enthält Oberfläche und Profil. Originaldateien liegen unter `embed/public/molecules/`. Für eine weitere lokale Struktur dort die Datei ablegen und in `src/embed/profile.ts` Dateiname, Titel, ggf. PDB-ID, biologische Einheit und Kettenfarben festlegen. Danach erneut bauen und paketieren. Jedes Paket zeigt das beim Build gewählte Profil.

## Joomla-Modul 294

1. ZIP entpacken und den gesamten Ordner `molecular-viewer-embed` nach `/media/sivex/` auf dem EMG-Webserver kopieren.
2. Unter derselben HTTPS-Herkunft wie die Joomla-Seite die Datei `/media/sivex/molecular-viewer-embed/index.html` direkt öffnen und beide Modelle prüfen.
3. Im HTML-Modus des Custom-Moduls 294 den bisherigen Inhalt inklusive jQuery, 3Dmol, Download-Aufruf und Modul-CSS durch das folgende Snippet ersetzen. Falls Joomla den Styleblock filtert, dieselben Regeln im lokalen Template-Stylesheet hinterlegen.
4. Die Chemie-Seite auf Desktop und echtem iPad prüfen. Die Mindesthöhe von 440 px hält die Bedienelemente auch bei 320 px Modulbreite sichtbar. Der Rahmen wächst bis 800 px Breite; auf kleinen Fenstern nähert sich das Format einem Quadrat.

```html
<style>
  .sivex-molecular-embed {
    display: block;
    box-sizing: border-box;
    width: 100%;
    max-width: 800px;
    height: auto;
    min-height: 440px;
    aspect-ratio: 4 / 3;
    margin: 0 auto;
    border: 0;
  }
  @media (max-width: 500px) {
    .sivex-molecular-embed { aspect-ratio: 1 / 1; }
  }
</style>
<iframe class="sivex-molecular-embed"
        src="/media/sivex/molecular-viewer-embed/index.html"
        title="Interaktives 3D-Modell des menschlichen Hämoglobins"
        loading="lazy"
        referrerpolicy="no-referrer"></iframe>
```

Der Webserver muss HTML, CSS und JavaScript mit passenden MIME-Typen ausliefern. Für die spätere Produktivauslieferung kann der Webmaster am Embed-Pfad zusätzlich `Content-Security-Policy: frame-ancestors 'self'` als HTTP-Header setzen. Die Widget-Ressourcen liegen relativ zur eigenen `index.html`; bei einem anderen Zielpfad ändert sich nur `src` des iframe.

Originaldaten und Prüfsumme stehen in `MOLEKUELDATEN.md`, Bibliothekslizenzen in `LIZENZEN.txt`.
