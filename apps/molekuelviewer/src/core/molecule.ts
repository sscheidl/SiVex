/**
 * Datenmodell des Molecular Core. Unabhängig von NGL und von der Oberfläche.
 *
 * Grundsatz: Die eingelesenen Originaldaten (Atome, Bindungen, Koordinaten) werden nach dem
 * Import eingefroren und nie verändert. Geometrische Transformationen erzeugen neue
 * Koordinatenfelder (siehe transform.ts), Kamerabewegungen berühren die Daten überhaupt nicht.
 */

export type BondOrder = 1 | 2 | 3;

export interface Atom {
  /** Elementsymbol in Normalschreibweise ("C", "Cl") */
  readonly element: string;
  /** Atomname aus der Datei (z. B. "CA"), sonst leer */
  readonly name: string;
  readonly charge: number;
}

export interface Bond {
  readonly a: number;
  readonly b: number;
  /** Kekulé-Bindungsordnung (1, 2, 3); bei aromatischen Bindungen eine gültige Grenzformel */
  readonly order: BondOrder;
  /** Teil eines aromatischen Rings (für die Darstellung „delokalisiert“) */
  readonly aromatic: boolean;
}

export type FileFormat = 'sdf' | 'mol' | 'mol2' | 'xyz' | 'pdb' | 'mmcif';

/** Kleine Moleküle: vollständig vom Core verarbeitet. Makromoleküle: Parsing der Topologie durch die Rendering-Engine. */
export type MoleculeKind = 'small' | 'macro';

export type PolymerKind = 'protein' | 'nucleic' | 'mixed' | 'none';

export interface MacroSummary {
  readonly atomCount: number;
  readonly chains: readonly string[];
  readonly polymer: PolymerKind;
  readonly residueCount: number;
  readonly hetGroups: readonly string[];
  readonly hasHydrogens: boolean;
  /** Anzahl in der Datei beschriebener biologischer Einheiten (mmCIF: pdbx_struct_assembly, PDB: REMARK 350) */
  readonly assemblyCount: number;
  /** true, wenn die erste biologische Einheit nicht der asymmetrischen Einheit entspricht */
  readonly assemblyDiffers: boolean;
  readonly title: string;
  readonly idCode: string;
  readonly modelCount: number;
}

export interface Molecule {
  readonly kind: MoleculeKind;
  readonly name: string;
  readonly format: FileFormat;
  /** Nur bei kind = 'small' gefüllt */
  readonly atoms: readonly Atom[];
  readonly bonds: readonly Bond[];
  /** Originalkoordinaten (x0,y0,z0,x1,…), eingefroren */
  readonly positions: Readonly<Float32Array>;
  /** Aromatische Ringe als Atomindex-Listen */
  readonly aromaticRings: readonly (readonly number[])[];
  /** Nur bei kind = 'macro' */
  readonly macro?: MacroSummary;
  /** Unveränderter Dateitext (für Makromoleküle an die Rendering-Engine übergeben) */
  readonly sourceText: string;
  /** Hinweise beim Import (z. B. „Bindungen aus Abständen ermittelt“) */
  readonly warnings: readonly string[];
}

/** Friert ein Molekül samt Arrays ein. Float32Array lässt sich nicht einfrieren; der Core gibt daher nur Kopien heraus. */
export function freezeMolecule(m: Molecule): Molecule {
  for (const a of m.atoms) Object.freeze(a);
  for (const b of m.bonds) Object.freeze(b);
  for (const r of m.aromaticRings) Object.freeze(r);
  Object.freeze(m.atoms);
  Object.freeze(m.bonds);
  Object.freeze(m.aromaticRings);
  Object.freeze(m.warnings);
  if (m.macro) Object.freeze(m.macro);
  return Object.freeze(m);
}

/** Liefert eine Kopie der Originalkoordinaten. */
export function copyPositions(m: Molecule): Float32Array {
  return new Float32Array(m.positions);
}

export function formulaOf(m: Molecule): string {
  const counts = new Map<string, number>();
  for (const a of m.atoms) counts.set(a.element, (counts.get(a.element) ?? 0) + 1);
  // Hill-Notation: C, H, dann alphabetisch; ohne C alles alphabetisch
  const keys = [...counts.keys()];
  const hasC = counts.has('C');
  keys.sort((x, y) => {
    if (hasC) {
      const rank = (e: string) => (e === 'C' ? 0 : e === 'H' ? 1 : 2);
      const d = rank(x) - rank(y);
      if (d !== 0) return d;
    }
    return x.localeCompare(y);
  });
  return keys.map((k) => k + (counts.get(k)! > 1 ? counts.get(k) : '')).join('');
}
