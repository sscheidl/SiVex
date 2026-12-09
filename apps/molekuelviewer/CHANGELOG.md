# Änderungen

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
