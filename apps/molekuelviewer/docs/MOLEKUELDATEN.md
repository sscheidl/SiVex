# Moleküldaten: Herkunft, Stereochemie, Lizenz

Stand: 09.12.2026 · 47 Strukturen (40 kleine Moleküle, 7 Makromoleküle)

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

## 2. Makromoleküle (7)

Die Röntgenstrukturen stammen aus der Protein Data Bank (wwPDB). PDB-Daten stehen unter **CC0 1.0** (wwPDB-Nutzungsbedingungen). Die RCSB-Server waren aus der Entwicklungsumgebung nicht erreichbar. Die Dateien wurden deshalb aus öffentlichen Test-Datensätzen quelloffener Projekte auf GitHub übernommen und unverändert (Byte für Byte) eingebunden.

| Struktur | PDB | Methode, Auflösung | Erstveröffentlichung | Biologische Einheit | Herkunft der Datei | SHA-256 |
| --- | --- | --- | --- | --- | --- | --- |
| Hämoglobin, Desoxy-Form (Mensch) | 4HHB | Röntgen, 1,74 Å | Fermi, Perutz, Shaanan, Fourme, J. Mol. Biol. 175 (1984) | Tetramer α₂β₂ = asymmetrische Einheit | molstar/molstar@edf9a56, `packages/seq/examples/fixtures/structures/4HHB.cif.gz` (dort 2026-11-20 direkt von files.rcsb.org; Prüfsumme der entpackten Datei mit der dort dokumentierten identisch) | `2d3ca1bf21ddff35af2e2bc5d331720f7bfc46a16c4829ea3ec1b41062d5f5a6` |
| Transfer-RNA Phe (Hefe) | 1EHZ | Röntgen, 1,93 Å | Shi, Moore, RNA (2000) | Monomer | molstar/molstar@edf9a56, ebenda `1EHZ.cif.gz` (Prüfsumme wie dokumentiert) | `3021dd2b6461f850bb66d6748d3c22a5e1bb6cc891c625c15d793f38215b28ab` |
| Lysozym (Hühnereiweiß) | 1AKI | Röntgen, 1,5 Å | Artymiuk et al. (1982) | Monomer | biotite-dev/biotite@24c8020, `tests/structure/data/pdb/1aki.cif` | `16d16e232218abc7ce6352d76126821c23e7a79d88e1fc709368f269c6762f47` |
| B-DNA-Dodecamer CGCGAATTCGCG | 1BNA | Röntgen, 1,9 Å | Drew et al., PNAS 78 (1981) | Doppelstrang = asymmetrische Einheit | biotite-dev/biotite@24c8020, `tests/structure/data/base_pairs/1bna.cif` | `10de0d89ea848ae1c7375457a68531e7dd0ca854b5712b29a030ba53c5653721` |
| Ubiquitin | 1UBQ | Röntgen, 1,8 Å | Vijay-Kumar et al., J. Mol. Biol. 194 (1987) | Monomer | 3dmol/3Dmol.js@2cd4c0c, `tests/test_structs/1ubq.cif` | `2447e40c87fa62ab4e5757de17b740bce45a0662fb7a25ad3bcb94030cdc9dea` |
| Crambin | 1CRN | Röntgen, 1,5 Å | Teeter (1984) | Monomer | nglviewer/ngl@0db8803, `data/1CRN.cif` | `383b1948b13742f6b4feb105846415f45c4b56b6a7996c44a6c0cba74f704ee2` |
| Grün fluoreszierendes Protein | 1EMA | Röntgen, 1,9 Å | Ormö et al., Science 273 (1996) | Monomer | nglviewer/ngl@0db8803, `data/1ema.cif` | `f70a769b30faa2d0d46d732c4e53ab92acf4035e1906f8165ad37dbd85a427a1` |

**Einschränkungen dieser Dateien:**

- 4HHB und 1EHZ sind nachweislich aktuelle RCSB-Dateien.
- 1UBQ, 1CRN und 1EMA tragen noch das ältere Revisionsformat (`_database_PDB_rev`). Es sind ältere Dateiversionen.
- Abgleich durch die Codex-Review (09.12.2026) mit der aktuellen RCSB-Fassung: 1AKI, 1EHZ und 4HHB sind bytegleich; 1BNA, 1CRN, 1EMA und 1UBQ unterscheiden sich in Metadaten, die Atomkoordinaten sind identisch.
- **Vor Version 1.0 alle sieben Dateien durch aktuelle Downloads von files.rcsb.org ersetzen** und die Prüfsummen hier eintragen. Der Unit-Test erzwingt den Eintrag.

**Myoglobin fehlt.** Die Vorgabe nennt Myoglobin als Teststruktur. In keiner erreichbaren Quelle fand sich eine unveränderte Myoglobin-Datei: Die einzige gefundene (2MB5 in Acellera/moleculekit) ist ohne Kopfdaten und mit umbenannten Resten bearbeitet und wurde verworfen. Ersatzweise zeigt Hämoglobin dieselbe Globin-Faltung samt Häm. Nachtrag: 1MBN oder 1A6M (mmCIF) von files.rcsb.org laden, nach `public/molecules/` legen und einen Eintrag in `src/library/catalog.ts` ergänzen (siehe HANDOVER.md).

**Asymmetrische Einheit und biologische Einheit:** Bei allen sieben Katalogstrukturen sind beide identisch (geprüft über `pdbx_struct_assembly_gen`: Operator „1“, alle Ketten). Der Viewer erkennt Abweichungen bei importierten Dateien (mmCIF: `pdbx_struct_assembly_gen`; PDB: `REMARK 350`). Nur dann bietet er unter „Ansicht → Einheit“ die Umschaltung an.
