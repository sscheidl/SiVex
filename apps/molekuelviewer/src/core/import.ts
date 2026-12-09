/**
 * Importpipeline: Formaterkennung → Prüfung → Parser → eingefrorenes Molekül.
 * Läuft vollständig lokal im Browser; es findet kein Netzwerkzugriff statt.
 */
import { ImportError } from './errors';
import { freezeMolecule, type Atom, type Bond, type FileFormat, type Molecule } from './molecule';
import { findRings, kekulize, perceiveAromaticRings, type RawBond } from './perception';
import { parseMolfile } from './formats/sdf';
import { parseMol2 } from './formats/mol2';
import { parseXyz } from './formats/xyz';
import { summarizeMmcif, summarizePdb } from './formats/macro';
import type { SmallParse } from './formats/types';

/** Obergrenzen mit Blick auf Schul-iPads (begrenzter GPU-Speicher). */
export const LIMITS = {
  maxBytes: 60 * 1024 * 1024,
  maxSmallAtoms: 2000,
  maxMacroAtoms: 250_000,
  warnMacroAtoms: 60_000,
} as const;

export const FORMAT_LABEL: Record<FileFormat, string> = {
  sdf: 'SDF', mol: 'MOL', mol2: 'MOL2', xyz: 'XYZ', pdb: 'PDB', mmcif: 'mmCIF',
};

export const ACCEPTED_EXTENSIONS = ['.sdf', '.sd', '.mol', '.mol2', '.xyz', '.pdb', '.ent', '.cif', '.mmcif', '.gz'];

function extensionFormat(fileName: string): FileFormat | undefined {
  const n = fileName.toLowerCase().replace(/\.gz$/, '');
  if (/\.(sdf|sd)$/.test(n)) return 'sdf';
  if (/\.mol$/.test(n)) return 'mol';
  if (/\.mol2$/.test(n)) return 'mol2';
  if (/\.xyz$/.test(n)) return 'xyz';
  if (/\.(pdb|ent)$/.test(n)) return 'pdb';
  if (/\.(cif|mmcif)$/.test(n)) return 'mmcif';
  return undefined;
}

/** Erkennt das Format am Inhalt. */
export function sniffFormat(text: string): FileFormat | undefined {
  const head = text.slice(0, 20000);
  if (/^@<TRIPOS>/m.test(head)) return 'mol2';
  if (/^data_/m.test(head) && /_atom_site\./.test(text)) return 'mmcif';
  if (/^(ATOM  |HETATM|HEADER|CRYST1|MODEL )/m.test(head)) return 'pdb';
  if (/V[23]000/.test(head.split('\n').slice(0, 6).join('\n')) || /^\$\$\$\$/m.test(head)) return /^\$\$\$\$/m.test(head) ? 'sdf' : 'mol';
  const lines = head.replace(/\r/g, '').split('\n');
  let s = 0;
  while (s < lines.length && !lines[s].trim()) s++;
  if (/^\s*\d+\s*$/.test(lines[s] ?? '') && /^\s*[A-Za-z]{1,2}\d*\s+[-+\d.eE]+\s+[-+\d.eE]+\s+[-+\d.eE]+/.test(lines[s + 2] ?? '')) return 'xyz';
  return undefined;
}

function looksBinary(bytes: Uint8Array): boolean {
  const n = Math.min(bytes.length, 4096);
  let bad = 0;
  for (let i = 0; i < n; i++) {
    const b = bytes[i];
    if (b === 0) return true;
    if (b < 9 || (b > 13 && b < 32)) bad++;
  }
  return n > 0 && bad / n > 0.05;
}

async function gunzip(bytes: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new ImportError('decompress', 'Dieser Browser kann gepackte Dateien (.gz) nicht entpacken. Bitte die Datei vorher entpacken.');
  }
  try {
    const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch {
    throw new ImportError('decompress', 'Die gepackte Datei (.gz) ist beschädigt und lässt sich nicht entpacken.');
  }
}

/** Liest Bytes (Datei, Drag-and-drop) und liefert ein geprüftes, eingefrorenes Molekül. */
export async function importBytes(fileName: string, input: Uint8Array): Promise<Molecule> {
  if (input.length === 0) throw new ImportError('empty', `Die Datei „${fileName}“ ist leer.`);
  if (input.length > LIMITS.maxBytes) throw new ImportError('too-large', `Die Datei ist zu groß (${(input.length / 1048576).toFixed(1)} MB; höchstens ${LIMITS.maxBytes / 1048576} MB).`);
  let bytes = input;
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
    bytes = await gunzip(bytes);
    if (bytes.length > LIMITS.maxBytes * 4) throw new ImportError('too-large', 'Die entpackte Datei ist zu groß.');
  }
  if (looksBinary(bytes)) throw new ImportError('binary', `„${fileName}“ ist keine Textdatei mit Molekülkoordinaten.`, 'Unterstützt werden SDF, MOL, MOL2, XYZ, PDB und mmCIF.');
  const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  return importText(fileName, text);
}

export function importText(fileName: string, text: string): Molecule {
  if (!text.trim()) throw new ImportError('empty', `Die Datei „${fileName}“ ist leer.`);
  const byExt = extensionFormat(fileName);
  const byContent = sniffFormat(text);
  const format = byContent ?? byExt;
  if (!format) throw new ImportError('unknown-format', `Das Dateiformat von „${fileName}“ wurde nicht erkannt.`, 'Unterstützt werden SDF, MOL, MOL2, XYZ, PDB und mmCIF.');
  const warnings: string[] = [];
  if (byExt && byContent && byExt !== byContent && !(byExt === 'mol' && byContent === 'sdf') && !(byExt === 'sdf' && byContent === 'mol')) {
    warnings.push(`Die Dateiendung passt nicht zum Inhalt; die Datei wurde als ${FORMAT_LABEL[byContent]} gelesen.`);
  }
  const baseName = fileName.replace(/\.gz$/i, '').replace(/\.[^.]+$/, '');
  if (format === 'pdb' || format === 'mmcif') {
    const macro = format === 'pdb' ? summarizePdb(text) : summarizeMmcif(text);
    if (macro.atomCount > LIMITS.maxMacroAtoms) {
      throw new ImportError('too-many-atoms', `Die Struktur ist mit ${macro.atomCount.toLocaleString('de-DE')} Atomen zu groß für eine flüssige Darstellung (höchstens ${LIMITS.maxMacroAtoms.toLocaleString('de-DE')}).`);
    }
    if (macro.atomCount > LIMITS.warnMacroAtoms) warnings.push('Große Struktur: Auf Tablets kann die Darstellung langsam sein. Oberflächen nur bei Bedarf einschalten.');
    if (macro.modelCount > 1) warnings.push(`Die Datei enthält ${macro.modelCount} Modelle (z. B. NMR); angezeigt wird das erste.`);
    return freezeMolecule({
      kind: 'macro', name: macro.title || macro.idCode || baseName, format,
      atoms: [], bonds: [], positions: new Float32Array(0), aromaticRings: [], macro, sourceText: text, warnings,
    });
  }
  const parsed = format === 'mol2' ? parseMol2(text) : format === 'xyz' ? parseXyz(text) : parseMolfile(text);
  return buildSmall(parsed, format === 'mol' && /^\$\$\$\$/m.test(text) ? 'sdf' : format, baseName, warnings, text);
}

export function buildSmall(p: SmallParse, format: FileFormat, fallbackName: string, warnings: string[] = [], sourceText = ''): Molecule {
  const n = p.elements.length;
  if (n === 0) throw new ImportError('no-atoms', 'Die Datei enthält keine Atome.');
  if (n > LIMITS.maxSmallAtoms) {
    throw new ImportError('too-many-atoms', `Die Datei enthält ${n} Atome. Für große Strukturen bitte PDB oder mmCIF verwenden (bis ${LIMITS.maxSmallAtoms} Atome in SDF, MOL2 und XYZ).`);
  }
  for (const v of p.positions) {
    if (!Number.isFinite(v)) throw new ImportError('invalid-coordinates', 'Die Datei enthält ungültige Koordinaten.');
  }
  // Doppelte Bindungen entfernen
  const seen = new Set<string>();
  const bonds: RawBond[] = [];
  for (const b of p.bonds) {
    const k = b.a < b.b ? `${b.a}-${b.b}` : `${b.b}-${b.a}`;
    if (seen.has(k)) continue;
    seen.add(k);
    bonds.push({ ...b });
  }
  const all3dFlat = p.positions.every((v, i) => i % 3 !== 2 || v === 0);
  if (n > 2 && all3dFlat) warnings.push('Alle z-Koordinaten sind 0: Die Datei enthält vermutlich nur eine 2D-Strukturformel, keine räumliche Struktur.');
  const flaggedAromatic = bonds.some((b) => b.aromatic);
  let aromaticRings: number[][] = [];
  if (flaggedAromatic) {
    const ringsAll = findRings(n, bonds, 7);
    const arom = new Set(bonds.filter((b) => b.aromatic).map((b) => (b.a < b.b ? `${b.a}-${b.b}` : `${b.b}-${b.a}`)));
    aromaticRings = ringsAll.filter((r) => r.every((a, k) => { const c = r[(k + 1) % r.length]; return arom.has(a < c ? `${a}-${c}` : `${c}-${a}`); }));
    if (!kekulize(p.elements, p.charges, bonds)) {
      warnings.push('Für die als aromatisch gekennzeichneten Bindungen ließ sich keine Grenzformel bestimmen; sie werden als Einfachbindungen gezeigt.');
    }
  } else {
    aromaticRings = perceiveAromaticRings(p.elements, bonds);
    const inArom = new Set<string>();
    for (const r of aromaticRings) r.forEach((a, k) => { const c = r[(k + 1) % r.length]; inArom.add(a < c ? `${a}-${c}` : `${c}-${a}`); });
    for (const b of bonds) b.aromatic = inArom.has(b.a < b.b ? `${b.a}-${b.b}` : `${b.b}-${b.a}`);
  }
  const atoms: Atom[] = p.elements.map((element, i) => ({ element, name: p.names[i] ?? '', charge: p.charges[i] ?? 0 }));
  const finalBonds: Bond[] = bonds.map((b) => ({ a: b.a, b: b.b, order: b.order, aromatic: b.aromatic }));
  return freezeMolecule({
    kind: 'small', name: p.name || fallbackName, format,
    atoms, bonds: finalBonds, positions: new Float32Array(p.positions), aromaticRings,
    sourceText, warnings: [...warnings, ...p.warnings],
  });
}
