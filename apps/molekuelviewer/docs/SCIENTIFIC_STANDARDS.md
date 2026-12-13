# Wissenschaftliche Standards

Leitlinie: fachlich korrekt im Rahmen der Schulchemie (Mittel- und Oberstufe), Modelle als Modelle kenntlich machen, keine Schein-Genauigkeit.

## 1. Koordinaten und Geometrie

- Kleine Moleküle sind berechnet (RDKit ETKDGv3 + MMFF94). Für acht kleine anorganische Moleküle gelten experimentelle Gasphasengeometrien. Herkunft je Datei: `MOLEKUELDATEN.md`.
- Unit-Tests prüfen Bindungslängen aller Katalogmoleküle gegen typische Bereiche:

  | Bindung | Bereich |
  | --- | --- |
  | C–C | 1,40–1,56 Å (konjugiert ab 1,40 Å) |
  | C=C | 1,31–1,37 Å |
  | C≡C | 1,18–1,22 Å |
  | C–H | 1,05–1,11 Å |
  | C=O | 1,15–1,24 Å |
  | O–H | 0,94–0,99 Å |
  | N≡N | 1,09–1,11 Å |

- Weitere Geometrietests: H₂O 104,5°, CO₂ und Ethin linear, Ethen planar, Benzol mit sechs gleich langen C–C-Bindungen (Abweichung < 0,005 Å), Cyclohexan und Glucose in Sesselform.
- Makromoleküle stammen unverändert aus der PDB (Röntgenstrukturen, meist ohne H-Atome). Der Viewer ergänzt keine Wasserstoffatome.

## 2. Atomradien

- **Van-der-Waals-Radien:** Bondi (1964); H 1,10 Å nach Rowland & Taylor (1996); ergänzt nach Mantina et al. (2009). Das ist derselbe Datensatz wie in NGL 2.5.0.
  - Der Viewer übergibt NGL die Radien ausdrücklich aus dem Core (`radiusType: data`). So beruhen Kalottenmodell und Tests auf einer einzigen Tabelle.
  - Für Übergangsmetalle übernimmt die Tabelle NGL-Werte ohne Einzelbeleg.
- **Kalottenmodell:** Kugelradius = r(vdW) × 1,00, ohne Skalierung.
- **Kugel-Stab-Modell:** 0,28 × r(vdW). Das ist eine Darstellungskonvention, keine physikalische Größe. Die Info-Leiste nennt die Radienquelle.
- **Kovalenzradien:** Cordero et al. (2008). Sie werden nur zur Bindungserkennung in XYZ-Dateien verwendet.

## 3. Bindungen

- Doppel- und Dreifachbindungen werden als zwei bzw. drei parallele Stäbe gezeichnet (NGL `multipleBond: symmetric`). Getestet an Ethen, Ethin und CO₂: Bindungsordnungen 2/3 kommen in NGL an.
- **Aromaten**, zwei Darstellungen:
  - „Delokalisiert“ (Voreinstellung): alle Ringbindungen gleich als Einzelstab, dazu ein gestrichelter Kreis im Ring. Das entspricht der Schulschreibweise.
  - „Grenzformel“: eine mesomere Kekulé-Grenzformel.
  - Die Geometrie ist in beiden Fällen identisch (Test).
- **Aromatenerkennung** bei Kekulé-Eingabe: nur benzoide Sechsringe aus C/N, in denen jedes Ringatom genau eine Doppelbindung innerhalb des Ring­systems trägt. Das erfasst Benzol, Phenol, ASS, Pyridin und Naphthalin.
  - **Bewusst nicht erkannt** werden Fünfringe (Pyrrol, Furan, Imidazol) und Ringe mit exocyclischem C=O (z. B. die Pyrimidindion-Einheit in Coffein). Sie erscheinen in ihrer Grenzformel.
- Dateien mit aromatischen Bindungstypen (SDF-Typ 4, MOL2 „ar“) werden kekulisiert. Die Ringe gelten dann als aromatisch, wie es die Datei angibt.
- **Formalladungen** werden angezeigt (z. B. HNO₃ N⁺/O⁻, CO als C⁻≡O⁺). Partialladungen aus MOL2 werden nicht übernommen.
- **XYZ:** Bindungen aus Abständen (0,4 Å < d < r₁ + r₂ + 0,45 Å). Bindungsordnungen sind nicht bestimmbar, alle Bindungen gelten als Einfachbindungen. Der Viewer weist beim Öffnen darauf hin.

## 4. Stereochemie und Transformationen

- Die Stereodeskriptoren der Katalogmoleküle (R/S, E/Z) prüft der Generator anhand der 3D-Koordinaten. Ergebnis je Datei: `tools/small-molecules.lock.json`.
- Drehungen sind eigentliche Drehungen (Determinante +1), Spiegelungen echte Koordinatenspiegelungen (Determinante −1) um den Schwerpunkt der Originale.
- **Nachweis, dass eine Spiegelung kein Bildschirmeffekt ist:**
  - Unit-Test: Das Vorzeichen des Tetraedervolumens am Stereozentrum kehrt sich um.
  - Unit-Test: Die gespiegelte L-Milchsäure lässt sich durch Drehung mit der D-Milchsäure zur Deckung bringen (schwere Atome, RMSD < 0,35 Å); die ungespiegelte nicht (> 0,5 Å).
  - Browser-Test: Dieselbe Händigkeitsprüfung auf den Koordinaten, die NGL tatsächlich rendert.
- Zwei Spiegelungen ergeben eine Drehung, die Händigkeit entspricht dann wieder dem Original. Die Oberfläche zeigt den Zustand an: „Originallage“, „Gedreht“ oder „Spiegelbild des Originals“.
- Proteine lassen sich ebenfalls spiegeln. Das Ergebnis ist geometrisch korrekt: D-Aminosäuren, linksgängige Helices. Die Sekundärstrukturzuordnung stammt aus der Datei bzw. aus NGL und wird nicht neu berechnet.
- Keine automatische R/S-Benennung im Viewer (laut Auftrag nicht Bestandteil von 0.1).

## 5. Unterstützte Dateiformate

| Format | Varianten | Einschränkungen |
| --- | --- | --- |
| SDF / MOL | V2000 (feste Spalten, Rückfall auf Leerzeichentrennung), V3000 (Atom-/Bindungsblock, CHG=) | erstes Molekül einer SD-Datei (Hinweis); Abfrage-Bindungstypen 5–8 → einfach (Hinweis); keine Pseudoatome (R, A, Q, *); keine Stereo-Flags ausgewertet (Geometrie entscheidet); 2D-Dateien werden erkannt und gemeldet |
| MOL2 | Tripos; Element aus SYBYL-Typ, sonst aus Atomnamen | erstes Molekül; Typ „ar“ → kekulisiert; „am“ → 1; „du/un“ → 1 (Hinweis); „nc“ entfällt |
| XYZ | Element als Symbol oder Ordnungszahl (bis Kr); Atomnamen mit Ziffern („C1“) | erstes Bild; Bindungen aus Abständen, Ordnungen unbekannt |
| PDB | ATOM/HETATM, MODEL, HEADER, TITLE, REMARK 350 | erstes Modell; Topologie und Sekundärstruktur durch NGL |
| mmCIF | `_atom_site`, `pdbx_struct_assembly(_gen)`; Anführungszeichen und ;-Textfelder | erstes Modell; nur erster Datenblock |
| alle | auch gzip (`.gz`, DecompressionStream) | höchstens 60 MB Datei; bis 2000 Atome in SDF/MOL2/XYZ; bis 250 000 Atome in PDB/mmCIF (ab 60 000 Leistungshinweis) |

Die Endung entscheidet nicht allein: Der Inhalt bestimmt das Format; bei Widerspruch erscheint ein Hinweis.

## 6. Bekannte fachliche Grenzen

- Butan liegt in einer gauche-Konformation vor, nicht anti.
- O₂ ist als Valenzstrichformel mit Doppelbindung dargestellt. Der Diradikal-Grundzustand ist so nicht abgebildet; Hinweis im Katalog.
- SO₂, H₂SO₄ und HNO₃ zeigen eine Grenzformel (Doppelbindungen bzw. Formalladungen), keine Delokalisierung.
- Aminosäuren liegen in der neutralen Form vor, nicht als Zwitterion; Hinweis im Katalog.
- Myoglobin (1A6M) zeigt in den Atomdarstellungen alternative Seitenkettenlagen gleichzeitig (siehe `MOLEKUELDATEN.md`).
