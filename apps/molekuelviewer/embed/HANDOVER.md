# Übergabe zur Prüfung – Embed Edition

Die Embed Edition verwendet `embed/index.html` als eigenen Vite-Einstieg. Dadurch beschränkt sich das Web-ZIP auf die ruhige Ansicht und ihr lokales Profil. `src/embed/main.ts` steuert Bedienung, Sichtbarkeit und Lebenszyklus. Der gemeinsame Molecular Core prüft die Datei, der gemeinsame NGL-Adapter lädt sie in eine Stage. Der bestehende Datenskript-Lader wurde aus dem Katalogmodul herausgezogen, damit beide Einstiege ihn verwenden können.

Der NGL-Adapter unterstützt jetzt eine optionale Palette je Kette und einen expliziten Bühnenhintergrund. Die Werte für die Full Edition kommen weiterhin aus ihren vorhandenen Einstellungen. Bänder, Häm-Overlay und SiVex-Atommodell sind Ebenen desselben Renderers. Beim Modellwechsel ändert sich die Sichtbarkeit. Bei Kontextverlust wird die Stage freigegeben und der Bildschirm zeigt einen Hinweis zum Neuladen.

| Prüfpunkt | Fundstelle |
| --- | --- |
| Struktur, Farben und Häm | [Daten- und Lizenznachweis](MOLEKUELDATEN.md), [Profil](../src/embed/profile.ts), [Datentest](../tests/unit/embed-data.test.ts) |
| Netzwerk, Storage und Ressourcen | [CSP](index.html), [Lebenszyklus](../src/embed/main.ts), [Web-ZIP-Tests](../tests/embed/viewer.spec.ts) |
| Einbettung | [Joomla-Snippet und HTTPS-Pfad](README.md), [Musterseite aus dem ZIP](../tests/embed/serve-package.mjs) |
| iPad | In Safari auf einem echten iPad beide Ansichten, Drehen, Pinch, Wechsel, Reset und Scrollen neben der Zeichenfläche prüfen. |
| Regressionen | [Ergebnisse und offene Prüfungen](../docs/TESTBERICHT-EMBED.md), vorhandene Full-Edition-Paket- und Browsertests |

## Bildschirmfotos aus dem entpackten Web-ZIP

| Breite | Bänder | Kugel-Stab |
| --- | --- | --- |
| 800 px | [Desktop](../docs/screenshots/embed/desktop-baender.png) | [Desktop](../docs/screenshots/embed/desktop-kugel-stab.png) |
| 320 px | [Schmal](../docs/screenshots/embed/schmal-baender.png) | [Schmal](../docs/screenshots/embed/schmal-kugel-stab.png) |

Das Paket ist ein Prototyp. Der Webmaster kann nach Prüfung und Freigabe das Joomla-Modul anhand der README umstellen.
