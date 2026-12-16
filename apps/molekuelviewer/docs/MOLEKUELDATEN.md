# Moleküldaten: Herkunft, Stereochemie, Lizenz

Stand: 13.12.2026 · 48 Strukturen (40 kleine Moleküle, 8 Makromoleküle)

Alle Dateien liegen unter `public/molecules/`. Beim Build werden sie zusätzlich als Datenskripte `molecules/<datei>.js` ausgeliefert, damit die App auch per Doppelklick (`file://`) läuft. Inhalt und Prüfsummen der Originaldateien bleiben unverändert.

## 1. Kleine Moleküle (40)

### Verfahren

| Schritt | Werkzeug | Festlegung |
| --- | --- | --- |
| Identität | isomerischer SMILES in `src/library/small-molecules.json` | von SiVex kuratiert; je Eintrag ein PubChem-CID als Identitätsverweis |
| 3D-Koordinaten | RDKit 2026.09.3, ETKDGv3 | fester Zufallswert `20261209` |
| Geometrieoptimierung | MMFF94 (RDKit), max. 5000 Schritte | – |
| Ausnahme | experimentelle Gasphasengeometrie statt MMFF94 | H₂O, CO₂, NH₃, HCl, O₂, N₂, CO, SO₂ (siehe unten) |
| Ausgabe | MDL-Molfile V2000, Kekulé-Bindungsordnungen, alle H explizit | Kopfzeile 3 nennt das Verfahren |
| Prüfung beim Erzeugen | Summenformel gegen Sollwert; CIP-Deskriptoren (R/S, E/Z) aus den 3D-Koordinaten gegen Sollwert | Abbruch bei Abweichung |
| Nachweis | `tools/small-molecules.lock.json` | RDKit-Version, CIP-Ergebnis, SHA-256 je Datei |

Neu erzeugen: `npm run molecules` (`python3 -I tools/generate_small_molecules.py`, benötigt RDKit). Der Unit-Test `library.test.ts` vergleicht die Prüfsummen der Dateien mit dem Lockfile.

**Warum keine experimentellen Kristall- oder Datenbankkoordinaten?** PubChem und die PDB-Server waren aus der Entwicklungsumgebung nicht erreichbar (Netzwerk-Allowlist). Die berechneten Konformere sind für den Unterricht gleichwertig, weil auch PubChems 3D-Konformere berechnet sind (OMEGA/MMFF94s). Sie sind außerdem frei von Lizenzfragen und reproduzierbar.

**Warum experimentelle Werte für acht kleine anorganische Moleküle?** MMFF94 ist für diese Teilchen nicht parametrisiert. Erste Läufe ergaben z. B. N≡N 146 pm (experimentell 110 pm) und C=O in CO₂ 141 pm (116 pm). Deshalb setzt der Generator dort die experimentellen Gasphasengeometrien analytisch ein.

| Molekül | Bindungslänge | Winkel |
| --- | --- | --- |
| H₂O | 95,8 pm | 104,48° |
| CO₂ | 116,2 pm | linear |
| NH₃ | 101,2 pm | 106,67° (H–N–H) |
| HCl | 127,46 pm | – |
| O₂ | 120,75 pm | – |
| N₂ | 109,77 pm | – |
| CO | 112,83 pm | – |
| SO₂ | 143,2 pm | 119,5° |

Quelle der Werte: NIST Computational Chemistry Comparison and Benchmark Database (CCCBDB), experimentelle Geometrien. Die Codex-Review vom 09.12.2026 hat alle acht Einträge online mit der CCCBDB abgeglichen ([Bericht](reviews/2026-12-09-codex-review-0.1.0.md)). CO₂ (vorher 116,0 pm) und SO₂ (vorher 143,08 pm, 119,33°) wurden in 0.1.1 auf die dort tabellierten Werte gesetzt; die übrigen sechs stimmen innerhalb der Rundung.

### Katalog

Die PubChem-CIDs sind Identitätsverweise. Aus der Entwicklungsumgebung war PubChem nicht erreichbar. Die Codex-Review vom 09.12.2026 hat alle 40 CIDs über den InChIKey gegen PubChem geprüft; alle stimmen. Die chemische Identität ist zusätzlich durch Summenformel und CIP-Deskriptoren gesichert, die der Generator prüft.

| Name | Formel | Bereich | PubChem-CID | Koordinaten | CIP (Atomnummer in der Datei) | SHA-256 (Anfang) |
| --- | --- | --- | --- | --- | --- | --- |
| Wasser | H₂O | anorganisch | 962 | exp. | – | 7e5a18200d859648 |
| Kohlenstoffdioxid | CO₂ | anorganisch | 280 | exp. | – | d77d8ae7bdaa41c7 |
| Ammoniak | NH₃ | anorganisch | 222 | exp. | – | 70e687728ac096c5 |
| Chlorwasserstoff | HCl | anorganisch | 313 | exp. | – | 05ee26226119b4de |
| Sauerstoff | O₂ | anorganisch | 977 | exp. | – | b746fe83a3fd8f4e |
| Stickstoff | N₂ | anorganisch | 947 | exp. | – | 8571406ed79d4ef3 |
| Kohlenstoffmonoxid | CO | anorganisch | 281 | exp. | – | d1eb7c3831825131 |
| Wasserstoffperoxid | H₂O₂ | anorganisch | 784 | MMFF94 | – | faf5df3d4dd9e70d |
| Schwefeldioxid | SO₂ | anorganisch | 1119 | exp. | – | 2d3feda24ff2d20b |
| Schwefelsäure | H₂SO₄ | anorganisch | 1118 | MMFF94 | – | e5cbdaddd17b0ea3 |
| Salpetersäure | HNO₃ | anorganisch | 944 | MMFF94 | – | 0d2396c53446e3a8 |
| Phosphorsäure | H₃PO₄ | anorganisch | 1004 | MMFF94 | – | 11659e95ddc78d48 |
| Methan | CH₄ | organisch | 297 | MMFF94 | – | 379ee921837c15d4 |
| Ethan | C₂H₆ | organisch | 6324 | MMFF94 | – | 93ddcc05fa399f0b |
| Ethen | C₂H₄ | organisch | 6325 | MMFF94 | – | 022c1b374cb2350c |
| Ethin | C₂H₂ | organisch | 6326 | MMFF94 | – | 3cf28a6c96725c18 |
| Propan | C₃H₈ | organisch | 6334 | MMFF94 | – | 99d6baf67841037c |
| Butan | C₄H₁₀ | organisch | 7843 | MMFF94 | – | e514226c215650df |
| Cyclohexan | C₆H₁₂ | organisch | 8078 | MMFF94 | – | d0d89557c67a2760 |
| Benzol | C₆H₆ | organisch | 241 | MMFF94 | – | 952b918900cdbefd |
| Methanol | CH₃OH | organisch | 887 | MMFF94 | – | 977de3f7eb24dc67 |
| Ethanol | C₂H₅OH | organisch | 702 | MMFF94 | – | bc957b77700cbb00 |
| Ethansäure (Essigsäure) | CH₃COOH | organisch | 176 | MMFF94 | – | 6b033d30f7ecdc35 |
| Propanon (Aceton) | CH₃COCH₃ | organisch | 180 | MMFF94 | – | fd3bc5b112fd0350 |
| Ethansäureethylester | CH₃COOC₂H₅ | organisch | 8857 | MMFF94 | – | 437bd7db49c1a05f |
| Phenol | C₆H₅OH | organisch | 996 | MMFF94 | – | 85d9ad4559dec8a7 |
| Harnstoff | CO(NH₂)₂ | organisch | 1176 | MMFF94 | – | 25703d6934268d92 |
| L-Milchsäure | CH₃CH(OH)COOH | Stereochemie | 107689 | MMFF94 | C2 = S | e97ea4f80222d3d3 |
| D-Milchsäure | CH₃CH(OH)COOH | Stereochemie | 61503 | MMFF94 | C2 = R | 6d049b2c9f41fd6c |
| L-Alanin | CH₃CH(NH₂)COOH | Stereochemie | 5950 | MMFF94 | C2 = S | 1e5699bfb8fa40cd |
| D-Alanin | CH₃CH(NH₂)COOH | Stereochemie | 71080 | MMFF94 | C2 = R | 5bc5f92683b4dae6 |
| D-Glycerinaldehyd | C₃H₆O₃ | Stereochemie | 79014 | MMFF94 | C3 = R | 1f61c9ea64f3699e |
| (E)-But-2-en | C₄H₈ | Stereochemie | 62695 | MMFF94 | C2=C3: E | da69407e012dc7dd |
| (Z)-But-2-en | C₄H₈ | Stereochemie | 5287573 | MMFF94 | C2=C3: Z | 8e8af9bbfa5bd6ad |
| α-D-Glucopyranose | C₆H₁₂O₆ | Biochemie | 79025 | MMFF94 | C1 = S, C2 = R, C3 = S, C4 = S, C5 = R ¹ | b64c2da6802b5fd1 |
| β-D-Glucopyranose | C₆H₁₂O₆ | Biochemie | 64689 | MMFF94 | C1 = R, C2 = R, C3 = S, C4 = S, C5 = R ¹ | 704874be45a1b90f |
| Glycin | H₂NCH₂COOH | Biochemie | 750 | MMFF94 | – (achiral) | 54960fe34dfda63a |
| Coffein | C₈H₁₀N₄O₂ | Biochemie | 2519 | MMFF94 | – | d6245f9f17b56267 |
| Acetylsalicylsäure | C₉H₈O₄ | Biochemie | 2244 | MMFF94 | – | 5eab0cb664ebf0d9 |
| Ölsäure | C₁₇H₃₃COOH | Biochemie | 445639 | MMFF94 | C9=C10: Z | 6cec942a7f6e8f65 |

¹ Nummerierung nach Kohlenhydratnomenklatur. In der Datei tragen diese Atome die Nummern C5 (Glucose-C1), C7 (C2), C9 (C3), C11 (C4) und C3 (C5). Die Sesselkonformation ⁴C₁ wurde über die Ringtorsionswinkel geprüft (±53–62°).

Weitere Konformationshinweise: Cyclohexan in Sesselform (Torsionen ±54°). Butan liegt in einer gauche-Konformation vor (C–C–C–C −65°), nicht in der energetisch günstigsten anti-Form. Für den Unterricht zur Konformation ggf. austauschen (siehe HANDOVER.md).

**Lizenz:** Die Koordinatendateien sind von SiVex erzeugt und stehen unter CC0 1.0. Sie sind frei verwendbar, auch ohne Namensnennung. Die SMILES-Zeichenketten sind Fakten und nicht schutzfähig.

## 2. Makromoleküle (8)

Die Röntgenstrukturen stammen aus der Protein Data Bank (wwPDB). PDB-Daten stehen unter **CC0 1.0** (wwPDB-Nutzungsbedingungen). Alle acht Dateien entsprechen Byte für Byte dem Download von `https://files.rcsb.org/download/<Kennung>.cif` am 13.12.2026.

| Struktur | PDB | Methode, Auflösung | Erstveröffentlichung | Biologische Einheit | Herkunft der Datei | SHA-256 |
| --- | --- | --- | --- | --- | --- | --- |
| Hämoglobin, Desoxy-Form (Mensch) | 4HHB | Röntgen, 1,74 Å | Fermi, Perutz, Shaanan, Fourme, J. Mol. Biol. 175 (1984) | Tetramer α₂β₂ = asymmetrische Einheit | files.rcsb.org, abgerufen 13.12.2026 (seit 0.1.0 unverändert) | `2d3ca1bf21ddff35af2e2bc5d331720f7bfc46a16c4829ea3ec1b41062d5f5a6` |
| Myoglobin, Oxy-Form (Pottwal) | 1A6M | Röntgen, 1,0 Å | Vojtěchovský, Chu, Berendzen, Sweet, Schlichting, Biophys. J. 77 (1999) | Monomer | files.rcsb.org, abgerufen 13.12.2026 | `25ae24d2b518a7cb7ef24aeb1eb3fc5c35707ce4e696956d11b8f9fdf9fa7218` |
| Transfer-RNA Phe (Hefe) | 1EHZ | Röntgen, 1,93 Å | Shi, Moore, RNA (2000) | Monomer | files.rcsb.org, abgerufen 13.12.2026 (seit 0.1.0 unverändert) | `3021dd2b6461f850bb66d6748d3c22a5e1bb6cc891c625c15d793f38215b28ab` |
| Lysozym (Hühnereiweiß) | 1AKI | Röntgen, 1,5 Å | Artymiuk et al. (1982) | Monomer | files.rcsb.org, abgerufen 13.12.2026 (seit 0.1.0 unverändert) | `16d16e232218abc7ce6352d76126821c23e7a79d88e1fc709368f269c6762f47` |
| B-DNA-Dodecamer CGCGAATTCGCG | 1BNA | Röntgen, 1,9 Å | Drew et al., PNAS 78 (1981) | Doppelstrang = asymmetrische Einheit | files.rcsb.org, abgerufen 13.12.2026 | `76d550f32963de46f4f3c63caacb530f91a24f333fbc4312766d240b14e8cf30` |
| Ubiquitin | 1UBQ | Röntgen, 1,8 Å | Vijay-Kumar et al., J. Mol. Biol. 194 (1987) | Monomer | files.rcsb.org, abgerufen 13.12.2026 | `056f98710cb2b36f633c45e41902a02eb446e82871da21ff2dd44f74a56ca0f6` |
| Crambin | 1CRN | Röntgen, 1,5 Å | Teeter (1984) | Monomer | files.rcsb.org, abgerufen 13.12.2026 | `23787562c427d7c1abe5420e86d5f1d0a6c7007dec1e8ce85645a6d69c32e8ba` |
| Grün fluoreszierendes Protein | 1EMA | Röntgen, 1,9 Å | Ormö et al., Science 273 (1996) | Monomer | files.rcsb.org, abgerufen 13.12.2026 | `b7d583424b6f960a7421fd4c88cdb6bbb10025667cd863d8cd14f70bc775aceb` |

**Hinweise zu diesen Dateien:**

- 1BNA, 1CRN, 1EMA und 1UBQ lagen bis 0.1.1 in älterer Fassung vor (aus Test-Datensätzen auf GitHub) und wurden in 0.1.2 ersetzt. Die Atomkoordinaten sind unverändert (Atom für Atom verglichen). In 1EMA ist der Chromophor (Rest CRO, 22 Atome) jetzt als `HETATM` statt `ATOM` geführt; er bleibt Teil der Kette.
- 1A6M ist hochaufgelöst und enthält für einen Teil der Seitenketten und Wassermoleküle zwei Lagen (A/B, je 139 Atome). In der Darstellung „Atome“ und „Kalotten“ sind beide Lagen gleichzeitig zu sehen; die Bänder sind davon nicht betroffen. Die Datei enthält außerdem zwei Sulfat-Ionen aus der Kristallisation. Sie erscheinen mit dem Häm als Liganden.
- Die Dateien dürfen nicht umformatiert werden, auch nicht durch die Zeilenenden-Umwandlung von Git unter Windows (`.gitattributes` in diesem App-Ordner). Der Unit-Test vergleicht die Prüfsummen.

**Asymmetrische Einheit und biologische Einheit:** Bei allen acht Katalogstrukturen sind beide identisch (geprüft über `pdbx_struct_assembly_gen`: Operator „1“, alle Ketten). Der Viewer erkennt Abweichungen bei importierten Dateien (mmCIF: `pdbx_struct_assembly_gen`; PDB: `REMARK 350`). Nur dann bietet er unter „Ansicht → Einheit“ die Umschaltung an.

## 3. Embed Edition

Die zusätzlich ausgelieferte Struktur 1A3N gehört zum lokalen Embed-Profil. Der eigene [Daten- und Lizenznachweis](../embed/MOLEKUELDATEN.md) erläutert die biologische Einheit, Häm-Prüfung, Farben und Prüfsumme. Der bestehende Katalogeintrag 4HHB bleibt Bestandteil der Full Edition.
