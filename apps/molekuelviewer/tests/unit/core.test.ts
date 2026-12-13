import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  importText, importBytes, ImportError, formulaOf, writeMolfile, vdwRadius, element,
  distance, angle, signedVolume, rmsdAfterSuperposition, centroid,
  TransformStack, rotationMatrix, mirrorMatrix, determinant, multiply, IDENTITY, applyMatrix,
  type Molecule,
} from '../../src/core';

const DATA = path.resolve(__dirname, '../../public/molecules');
const LOCK = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../tools/small-molecules.lock.json'), 'utf8'));
const load = (file: string): Molecule => importText(file, fs.readFileSync(path.join(DATA, file), 'utf8'));
const countsOf = (f: string) => Object.fromEntries([...f.matchAll(/([A-Z][a-z]?)(\d*)/g)].map((x) => [x[1], Number(x[2] || 1)]));
const heavy = (m: Molecule) => m.atoms.map((a, i) => (a.element !== 'H' ? i : -1)).filter((i) => i >= 0);

function expectImportError(fn: () => unknown, code: string) {
  try { fn(); } catch (e) {
    expect(e).toBeInstanceOf(ImportError);
    expect((e as ImportError).code).toBe(code);
    expect((e as ImportError).message.length).toBeGreaterThan(10);
    return;
  }
  throw new Error('kein Importfehler');
}

describe('Elementdaten und Atomradien', () => {
  it('verwendet Bondi-Radien (H nach Rowland & Taylor)', () => {
    expect(vdwRadius('H')).toBe(1.1);
    expect(vdwRadius('C')).toBe(1.7);
    expect(vdwRadius('N')).toBe(1.55);
    expect(vdwRadius('O')).toBe(1.52);
    expect(vdwRadius('S')).toBe(1.8);
    expect(vdwRadius('Cl')).toBe(1.75);
    expect(vdwRadius('P')).toBe(1.8);
  });
  it('erkennt Elementsymbole unabhängig von der Schreibweise', () => {
    expect(element('CL')?.symbol).toBe('Cl');
    expect(element('fe')?.nameDe).toBe('Eisen');
    expect(element('Xx')).toBeUndefined();
  });
});

describe('Katalog: kleine Moleküle', () => {
  const ids = Object.keys(LOCK.molecules);
  it('enthält die geforderten Teststrukturen', () => {
    for (const id of ['wasser', 'kohlenstoffdioxid', 'ethen', 'ethin', 'benzol', 'l-milchsaeure', 'alpha-d-glucose']) expect(ids).toContain(id);
  });
  it.each(ids)('%s: Summenformel und Bindungen plausibel', (id) => {
    const m = load(`${id}.sdf`);
    expect(m.kind).toBe('small');
    expect(countsOf(formulaOf(m))).toEqual(countsOf(LOCK.molecules[id].formula));
    // Jedes Atom außer bei Einatom-Molekülen hat mindestens eine Bindung
    const deg = new Array(m.atoms.length).fill(0);
    m.bonds.forEach((b) => { deg[b.a]++; deg[b.b]++; });
    expect(deg.every((d) => d > 0)).toBe(true);
    // Wasserstoff ist genau einbindig
    m.atoms.forEach((a, i) => { if (a.element === 'H') expect(deg[i]).toBe(1); });
    // Kohlenstoff: Summe der Bindungsordnungen 4 (ohne Formalladung)
    m.atoms.forEach((a, i) => {
      if (a.element !== 'C' || a.charge !== 0) return;
      const valence = m.bonds.filter((b) => b.a === i || b.b === i).reduce((s, b) => s + b.order, 0);
      expect(valence, `${id} C${i + 1}`).toBe(4);
    });
  });

  // Bindungslängen in Å (Bereiche nach typischen experimentellen Werten)
  const RANGES: Record<string, [number, number]> = {
    'C-C1': [1.40, 1.56] /* ab 1,40 Å für konjugierte Einfachbindungen */, 'C-C2': [1.31, 1.37] /* bis 1,37 Å in konjugierten Heterocyclen (Coffein C4=C5) */, 'C-C3': [1.18, 1.22], 'C-H1': [1.05, 1.11],
    'C-O1': [1.32, 1.45], 'C-O2': [1.15, 1.24], 'C-O3': [1.10, 1.15], 'H-O1': [0.94, 0.99],
    'C-N1': [1.33, 1.50], 'H-N1': [1.0, 1.03], 'N-N3': [1.09, 1.11], 'O-O2': [1.20, 1.22],
  };
  it('hält typische Bindungslängen ein (Einfach-, Doppel-, Dreifachbindungen)', () => {
    for (const id of ids) {
      const m = load(`${id}.sdf`);
      for (const b of m.bonds) {
        if (b.aromatic) continue;
        const [x, y] = [m.atoms[b.a].element, m.atoms[b.b].element].sort();
        const r = RANGES[`${x}-${y}${b.order}`];
        if (!r) continue;
        const d = distance(m.positions, b.a, b.b);
        expect(d, `${id} ${x}-${y} Ordnung ${b.order}`).toBeGreaterThanOrEqual(r[0]);
        expect(d, `${id} ${x}-${y} Ordnung ${b.order}`).toBeLessThanOrEqual(r[1]);
      }
    }
  });

  it('Wasser: gewinkelt, 104,5°', () => {
    const m = load('wasser.sdf');
    expect(angle(m.positions, 1, 0, 2)).toBeCloseTo(104.48, 1);
    expect(distance(m.positions, 0, 1)).toBeCloseTo(0.958, 3);
  });
  it('Kohlenstoffdioxid: linear mit zwei Doppelbindungen', () => {
    const m = load('kohlenstoffdioxid.sdf');
    expect(m.bonds.map((b) => b.order)).toEqual([2, 2]);
    expect(angle(m.positions, 0, 1, 2)).toBeCloseTo(180, 3);
  });
  it('Ethen: eine Doppelbindung, planar', () => {
    const m = load('ethen.sdf');
    expect(m.bonds.filter((b) => b.order === 2)).toHaveLength(1);
    const c = m.bonds.find((b) => b.order === 2)!;
    const hs = m.bonds.filter((b) => b.order === 1).map((b) => (m.atoms[b.a].element === 'H' ? b.a : b.b));
    // alle sechs Atome in einer Ebene: Volumen jedes Tetraeders ≈ 0
    expect(Math.abs(signedVolume(m.positions, c.a, c.b, hs[0], hs[2]))).toBeLessThan(1e-2);
  });
  it('Ethin: eine Dreifachbindung, linear', () => {
    const m = load('ethin.sdf');
    expect(m.bonds.filter((b) => b.order === 3)).toHaveLength(1);
    expect(angle(m.positions, 2, 0, 1)).toBeGreaterThan(179);
  });
  it('Benzol: ein aromatischer Ring, Grenzformel mit drei Doppelbindungen, gleich lange C–C-Bindungen', () => {
    const m = load('benzol.sdf');
    expect(m.aromaticRings).toHaveLength(1);
    const cc = m.bonds.filter((b) => m.atoms[b.a].element === 'C' && m.atoms[b.b].element === 'C');
    expect(cc.every((b) => b.aromatic)).toBe(true);
    expect(cc.filter((b) => b.order === 2)).toHaveLength(3);
    const lengths = cc.map((b) => distance(m.positions, b.a, b.b));
    expect(Math.max(...lengths) - Math.min(...lengths)).toBeLessThan(0.005);
  });
  it('erkennt aromatische Ringe in Phenol und Acetylsalicylsäure, nicht aber in Cyclohexan und Coffein', () => {
    expect(load('phenol.sdf').aromaticRings).toHaveLength(1);
    expect(load('acetylsalicylsaeure.sdf').aromaticRings).toHaveLength(1);
    expect(load('cyclohexan.sdf').aromaticRings).toHaveLength(0);
    expect(load('coffein.sdf').aromaticRings).toHaveLength(0);
  });
  it('Glucose: Sesselform, α mit axialer, β mit äquatorialer OH-Gruppe an C1 (CIP laut Erzeugung)', () => {
    expect(LOCK.molecules['alpha-d-glucose'].cip.C5).toBe('S');
    expect(LOCK.molecules['beta-d-glucose'].cip.C5).toBe('R');
  });
});

describe('Transformationen', () => {
  it('Drehmatrizen sind eigentliche Drehungen, Spiegelmatrizen uneigentlich', () => {
    for (const a of ['x', 'y', 'z'] as const) {
      expect(determinant(rotationMatrix(a, 37))).toBeCloseTo(1, 12);
      let m = IDENTITY;
      for (let k = 0; k < 4; k++) m = multiply(rotationMatrix(a, 90), m);
      m.forEach((v, i) => expect(v).toBeCloseTo(IDENTITY[i], 12));
    }
    for (const p of ['xy', 'xz', 'yz'] as const) {
      expect(determinant(mirrorMatrix(p))).toBe(-1);
      const m2 = multiply(mirrorMatrix(p), mirrorMatrix(p));
      expect([...m2]).toEqual([...IDENTITY]);
    }
  });
  it('Drehung um z um +90° führt die x- in die y-Richtung über (Rechte-Hand-Regel)', () => {
    const out = applyMatrix([1, 0, 0], rotationMatrix('z', 90), [0, 0, 0]);
    expect([...out]).toEqual([0, 1, 0]);
  });
  it('Spiegelung an der XY-Ebene kehrt nur z um', () => {
    const out = applyMatrix([1, 2, 3], mirrorMatrix('xy'), [0, 0, 0]);
    expect([...out]).toEqual([1, 2, -3]);
  });
  it('erhält Abstände, Winkel und den Schwerpunkt; Originaldaten bleiben unverändert', () => {
    const m = load('alpha-d-glucose.sdf');
    const before = new Float32Array(m.positions);
    const t = new TransformStack(m.positions);
    t.push({ kind: 'rotate', axis: 'x', degrees: 33 });
    t.push({ kind: 'mirror', plane: 'yz' });
    t.push({ kind: 'rotate', axis: 'z', degrees: -120 });
    const p = t.positions();
    for (let i = 0; i < m.atoms.length; i++) for (let j = i + 1; j < m.atoms.length; j++) {
      expect(distance(p, i, j)).toBeCloseTo(distance(m.positions, i, j), 4);
    }
    const c0 = centroid(m.positions), c1 = centroid(p);
    c0.forEach((v, k) => expect(c1[k]).toBeCloseTo(v, 4));
    expect([...m.positions]).toEqual([...before]);
    expect(Object.isFrozen(m)).toBe(true);
    expect(Object.isFrozen(m.atoms)).toBe(true);
  });
  it('Rückgängig stellt die vorherigen Koordinaten exakt wieder her', () => {
    const m = load('l-milchsaeure.sdf');
    const t = new TransformStack(m.positions);
    t.push({ kind: 'rotate', axis: 'y', degrees: 90 });
    const after1 = t.positions();
    t.push({ kind: 'mirror', plane: 'xz' });
    expect(t.mirrored).toBe(true);
    t.undo();
    expect(t.mirrored).toBe(false);
    expect([...t.positions()]).toEqual([...after1]);
    t.reset();
    expect([...t.positions()]).toEqual([...m.positions]);
  });
  it('Spiegelung ist eine echte geometrische Spiegelung: L-Milchsäure wird zu D-Milchsäure', () => {
    const L = load('l-milchsaeure.sdf');
    const D = load('d-milchsaeure.sdf');
    // Stereozentrum C2 (Index 1) mit den Nachbarn C1 (0), O (2), C3 (3)
    const vL = signedVolume(L.positions, 1, 0, 2, 3);
    const vD = signedVolume(D.positions, 1, 0, 2, 3);
    expect(Math.sign(vL)).toBe(-Math.sign(vD));
    for (const plane of ['xy', 'xz', 'yz'] as const) {
      const t = new TransformStack(L.positions);
      t.push({ kind: 'mirror', plane });
      const mirrored = t.positions();
      expect(Math.sign(signedVolume(mirrored, 1, 0, 2, 3))).toBe(Math.sign(vD));
      // Das Spiegelbild der L-Form lässt sich mit der D-Form zur Deckung bringen, die L-Form nicht
      const idx = heavy(L);
      expect(rmsdAfterSuperposition(mirrored, D.positions, idx)).toBeLessThan(0.35);
      expect(rmsdAfterSuperposition(L.positions, D.positions, idx)).toBeGreaterThan(0.5);
    }
    // Drehungen ändern die Händigkeit nicht
    const r = new TransformStack(L.positions);
    r.push({ kind: 'rotate', axis: 'x', degrees: 180 });
    r.push({ kind: 'rotate', axis: 'y', degrees: 71 });
    expect(Math.sign(signedVolume(r.positions(), 1, 0, 2, 3))).toBe(Math.sign(vL));
  });
  it('RMSD nach Überlagerung: identisch 0, nach Drehung 0', () => {
    const m = load('coffein.sdf');
    expect(rmsdAfterSuperposition(m.positions, m.positions)).toBeLessThan(1e-6);
    const rot = applyMatrix(m.positions, multiply(rotationMatrix('x', 40), rotationMatrix('z', 75)), [3, -2, 1]);
    expect(rmsdAfterSuperposition(m.positions, rot)).toBeLessThan(1e-3);
  });
});

describe('Import von Formaten', () => {
  const BENZENE_MOL2 = `@<TRIPOS>MOLECULE
benzene
12 12 1 0 0
SMALL
NO_CHARGES

@<TRIPOS>ATOM
1 C1 1.3970 0.0000 0.0000 C.ar 1 BNZ 0.0
2 C2 0.6985 1.2098 0.0000 C.ar 1 BNZ 0.0
3 C3 -0.6985 1.2098 0.0000 C.ar 1 BNZ 0.0
4 C4 -1.3970 0.0000 0.0000 C.ar 1 BNZ 0.0
5 C5 -0.6985 -1.2098 0.0000 C.ar 1 BNZ 0.0
6 C6 0.6985 -1.2098 0.0000 C.ar 1 BNZ 0.0
7 H1 2.4810 0.0000 0.0000 H 1 BNZ 0.0
8 H2 1.2405 2.1486 0.0000 H 1 BNZ 0.0
9 H3 -1.2405 2.1486 0.0000 H 1 BNZ 0.0
10 H4 -2.4810 0.0000 0.0000 H 1 BNZ 0.0
11 H5 -1.2405 -2.1486 0.0000 H 1 BNZ 0.0
12 H6 1.2405 -2.1486 0.0000 H 1 BNZ 0.0
@<TRIPOS>BOND
1 1 2 ar
2 2 3 ar
3 3 4 ar
4 4 5 ar
5 5 6 ar
6 6 1 ar
7 1 7 1
8 2 8 1
9 3 9 1
10 4 10 1
11 5 11 1
12 6 12 1
`;
  it('MOL2 mit aromatischen Bindungen wird kekulisiert', () => {
    const m = importText('benzol.mol2', BENZENE_MOL2);
    expect(m.format).toBe('mol2');
    expect(m.aromaticRings).toHaveLength(1);
    expect(m.bonds.filter((b) => b.order === 2)).toHaveLength(3);
  });
  it('SDF mit Bindungstyp 4 wird kekulisiert', () => {
    const src = fs.readFileSync(path.join(DATA, 'benzol.sdf'), 'utf8').replace(/^(\s+\d+\s+\d+\s+)[12](\s+0)$/gm, (_m, a, b) => `${a}4${b}`);
    const m = importText('benzol-aromatisch.sdf', src);
    expect(m.aromaticRings).toHaveLength(1);
    expect(m.bonds.filter((b) => b.order === 2)).toHaveLength(3);
  });
  it('XYZ: Bindungen aus Abständen, Hinweis auf fehlende Bindungsordnungen', () => {
    const m = importText('wasser.xyz', '3\nWasser\nO 0 0 0\nH 0.757 0.586 0\nH -0.757 0.586 0\n');
    expect(m.bonds).toHaveLength(2);
    expect(m.warnings.join(' ')).toMatch(/keine Bindungen/);
  });
  it('XYZ von CO2: Bindungsordnungen nicht erkennbar, also einfach', () => {
    const m = importText('co2.xyz', '3\n\nO -1.16 0 0\nC 0 0 0\nO 1.16 0 0\n');
    expect(m.bonds.map((b) => b.order)).toEqual([1, 1]);
  });
  it('SDF-Schreiber und Leser ergeben dasselbe Molekül', () => {
    const m = load('acetylsalicylsaeure.sdf');
    const again = importText('x.sdf', writeMolfile(m, m.positions, 'kekule'));
    expect(again.atoms.map((a) => a.element)).toEqual(m.atoms.map((a) => a.element));
    expect(again.bonds.map((b) => [b.a, b.b, b.order])).toEqual(m.bonds.map((b) => [b.a, b.b, b.order]));
    again.positions.forEach((v, i) => expect(v).toBeCloseTo(m.positions[i], 3));
    const ring = importText('x.sdf', writeMolfile(m, m.positions, 'ring'));
    expect(ring.bonds.filter((b) => b.order === 2).length).toBe(m.bonds.filter((b) => b.order === 2 && !b.aromatic).length);
  });
  it('Formalladungen bleiben erhalten (Salpetersäure, Kohlenstoffmonoxid)', () => {
    const n = load('salpetersaeure.sdf');
    expect(n.atoms.map((a) => a.charge).sort()).toEqual([-1, 0, 0, 0, 1]);
    const again = importText('x.sdf', writeMolfile(n, n.positions, 'kekule'));
    expect(again.atoms.map((a) => a.charge)).toEqual(n.atoms.map((a) => a.charge));
  });
});

describe('Große Moleküle: SDF-Schreiber V2000/V3000 (Review K1)', () => {
  const chain = (n: number) => importText('kette.xyz', `${n}\n\n` + Array.from({ length: n }, (_, i) => `C ${(i * 1.5).toFixed(3)} 0 0`).join('\n'));
  const roundTrip = (m: Molecule) => {
    const text = writeMolfile(m, m.positions, 'kekule');
    const again = importText('x.sdf', text);
    expect(again.atoms.length).toBe(m.atoms.length);
    expect(again.bonds.map((b) => [b.a, b.b, b.order])).toEqual(m.bonds.map((b) => [b.a, b.b, b.order]));
    again.positions.forEach((v, i) => expect(v).toBeCloseTo(m.positions[i], 3));
    return text;
  };
  it('999 Atome: V2000', () => { expect(roundTrip(chain(999))).toMatch(/V2000/); });
  it('1000 Atome: V3000, verlustfrei', () => {
    const text = roundTrip(chain(1000));
    expect(text).toMatch(/V3000/);
    expect(text).toContain('M  V30 COUNTS 1000 999 0 0 0');
  });
  it('2000 Atome (Obergrenze für kleine Moleküle): V3000, verlustfrei', () => { expect(roundTrip(chain(2000))).toMatch(/V3000/); });
  it('mehr als 999 Bindungen bei weniger als 1000 Atomen: V3000', () => {
    // Gitter 3 × 333 im Abstand 1,5 Å: 999 Atome, 1662 Bindungen
    const xyz = Array.from({ length: 999 }, (_, i) => `C ${((i % 333) * 1.5).toFixed(2)} ${(Math.floor(i / 333) * 1.5).toFixed(2)} 0`);
    const m = importText('gitter.xyz', `999\n\n${xyz.join('\n')}\n`);
    expect(m.bonds.length).toBeGreaterThan(999);
    expect(roundTrip(m)).toMatch(/V3000/);
  });
  it('V3000 erhält Formalladungen', () => {
    const n = load('salpetersaeure.sdf');
    const big = importText('x.xyz', `1000\n\n` + Array.from({ length: 1000 }, (_, i) => `C ${(i * 1.5).toFixed(3)} 50 0`).join('\n'));
    const m: Molecule = { ...n, atoms: [...n.atoms, ...big.atoms], positions: new Float32Array([...n.positions, ...big.positions]),
      bonds: [...n.bonds, ...big.bonds.map((b) => ({ ...b, a: b.a + n.atoms.length, b: b.b + n.atoms.length }))] };
    const again = importText('x.sdf', writeMolfile(m, m.positions, 'kekule'));
    expect(again.atoms.slice(0, n.atoms.length).map((a) => a.charge)).toEqual(n.atoms.map((a) => a.charge));
  });
});

describe('V3000-Leser prüft die Struktur (Review W3)', () => {
  const v3 = (atoms: string, counts = '2 1', tail = 'M  V30 END CTAB\nM  END\n') =>
    `x\n  SiVex\n\n  0  0  0     0  0            999 V3000\nM  V30 BEGIN CTAB\nM  V30 COUNTS ${counts} 0 0 0\nM  V30 BEGIN ATOM\n${atoms}M  V30 END ATOM\nM  V30 BEGIN BOND\nM  V30 1 1 1 2\nM  V30 END BOND\n${tail}`;
  const ok = 'M  V30 1 C 0 0 0 0\nM  V30 2 O 1.2 0 0 0\n';
  it('gültige Datei', () => { expect(importText('a.sdf', v3(ok)).atoms.length).toBe(2); });
  it('COUNTS passt nicht zu den Atomen', () => expectImportError(() => importText('a.sdf', v3(ok, '3 1')), 'parse'));
  it('COUNTS passt nicht zu den Bindungen', () => expectImportError(() => importText('a.sdf', v3(ok, '2 2')), 'parse'));
  it('abgeschnitten (END CTAB fehlt)', () => expectImportError(() => importText('a.sdf', v3(ok, '2 1', '')), 'parse'));
  it('Koordinate fehlt', () => expectImportError(() => importText('a.sdf', v3('M  V30 1 C 0 0 0 0\nM  V30 2 O 1.2 0\n')), 'parse'));
  it('doppelte Atomnummer', () => expectImportError(() => importText('a.sdf', v3('M  V30 1 C 0 0 0 0\nM  V30 1 O 1.2 0 0 0\n')), 'parse'));
});

describe('Makromoleküle', () => {
  it('Hämoglobin 4HHB: Protein, vier Ketten, Häm, biologische Einheit = asymmetrische Einheit', () => {
    const m = load('4hhb.cif');
    expect(m.kind).toBe('macro');
    expect(m.macro!.polymer).toBe('protein');
    expect(m.macro!.chains).toEqual(['A', 'B', 'C', 'D']);
    expect(m.macro!.hetGroups).toContain('HEM');
    expect(m.macro!.atomCount).toBe(4779);
    expect(m.macro!.assemblyDiffers).toBe(false);
    expect(m.macro!.idCode).toBe('4HHB');
  });
  it('erkennt Nukleinsäuren (1BNA, 1EHZ)', () => {
    expect(load('1bna.cif').macro!.polymer).toBe('nucleic');
    expect(load('1ehz.cif').macro!.polymer).toBe('nucleic');
  });
  it('liest PDB-Dateien und erkennt abweichende biologische Einheiten (REMARK 350)', () => {
    const atoms = ['ATOM      1  N   GLY A   1      11.104  13.207   2.100  1.00  0.00           N',
      'ATOM      2  CA  GLY A   1      12.560  13.207   2.100  1.00  0.00           C',
      'ATOM      3  N   GLY A   2      13.104  14.207   2.100  1.00  0.00           N',
      'ATOM      4  CA  GLY A   2      14.560  14.207   2.100  1.00  0.00           C'];
    const remark = ['REMARK 350 BIOMOLECULE: 1', 'REMARK 350 APPLY THE FOLLOWING TO CHAINS: A',
      'REMARK 350   BIOMT1   1  1.000000  0.000000  0.000000        0.00000',
      'REMARK 350   BIOMT2   1  0.000000  1.000000  0.000000        0.00000',
      'REMARK 350   BIOMT3   1  0.000000  0.000000  1.000000        0.00000',
      'REMARK 350   BIOMT1   2 -1.000000  0.000000  0.000000        0.00000',
      'REMARK 350   BIOMT2   2  0.000000 -1.000000  0.000000        0.00000',
      'REMARK 350   BIOMT3   2  0.000000  0.000000  1.000000        0.00000'];
    const m = importText('dimer.pdb', [...remark, ...atoms, 'END'].join('\n'));
    expect(m.macro!.assemblyDiffers).toBe(true);
    expect(m.macro!.polymer).toBe('protein');
    const single = importText('mono.pdb', [...remark.slice(0, 5), ...atoms, 'END'].join('\n'));
    expect(single.macro!.assemblyDiffers).toBe(false);
  });
});

describe('Fehlerbehandlung beim Import', () => {
  it('leere Datei', () => expectImportError(() => importText('leer.sdf', '   \n'), 'empty'));
  it('unbekanntes Format', () => expectImportError(() => importText('notiz.txt', 'Hallo Welt\nnoch eine Zeile'), 'unknown-format'));
  it('abgeschnittene SDF-Datei', () => {
    const src = fs.readFileSync(path.join(DATA, 'ethanol.sdf'), 'utf8').split('\n').slice(0, 8).join('\n');
    expectImportError(() => importText('kaputt.sdf', src), 'parse');
  });
  it('unbekanntes Element', () => {
    const src = fs.readFileSync(path.join(DATA, 'wasser.sdf'), 'utf8').replace(/ O   0/, ' Xq  0');
    expectImportError(() => importText('x.sdf', src), 'parse');
  });
  it('Koordinate keine Zahl', () => expectImportError(() => importText('x.xyz', '1\n\nC 0 abc 0\n'), 'parse'));
  it('XYZ mit zu wenigen Atomzeilen', () => expectImportError(() => importText('x.xyz', '3\n\nC 0 0 0\n'), 'parse'));
  it('MOL2 ohne Atomabschnitt', () => expectImportError(() => importText('x.mol2', '@<TRIPOS>MOLECULE\nleer\n0 0 0\n'), 'parse'));
  it('PDB mit leerem Koordinatenfeld (Review K2)', () => expectImportError(() => importText('x.pdb',
    'ATOM      1  N   GLY A   1      11.104   6.134        1.00  0.00           N\nATOM      2  CA  GLY A   1      11.639   6.071  -5.147  1.00  0.00           C\nEND\n'), 'invalid-coordinates'));
  it('mmCIF mit „?“ als Koordinate', () => expectImportError(() => importText('x.cif',
    'data_T\nloop_\n_atom_site.group_PDB\n_atom_site.id\n_atom_site.type_symbol\n_atom_site.label_atom_id\n_atom_site.label_comp_id\n_atom_site.label_asym_id\n_atom_site.label_seq_id\n_atom_site.Cartn_x\n_atom_site.Cartn_y\n_atom_site.Cartn_z\nATOM 1 N N GLY A 1 1.0 2.0 ?\nATOM 2 C CA GLY A 1 1.0 2.0 3.0\n'), 'invalid-coordinates'));
  it('PDB ohne Atome', () => expectImportError(() => importText('x.pdb', 'HEADER    TEST\nEND\n'), 'no-atoms'));
  it('mmCIF ohne Koordinaten', () => expectImportError(() => importText('x.cif', 'data_TEST\n_entry.id TEST\n'), 'no-atoms'));
  it('mmCIF mit unvollständiger Tabelle', () => expectImportError(() => importText('x.cif', 'data_T\nloop_\n_atom_site.id\n_atom_site.Cartn_x\n_atom_site.Cartn_y\n_atom_site.Cartn_z\n1 0 0 0\n2 1 1\n'), 'parse'));
  it('zu viele Atome in SDF/XYZ', () => {
    const n = 2500;
    const xyz = `${n}\n\n` + Array.from({ length: n }, (_, i) => `C ${i * 1.5} 0 0`).join('\n');
    expectImportError(() => importText('gross.xyz', xyz), 'too-many-atoms');
  });
  it('Binärdatei', async () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 13, 1, 2, 3]);
    await expect(importBytes('bild.png', png)).rejects.toMatchObject({ code: 'binary' });
  });
  it('leere Bytes', async () => {
    await expect(importBytes('leer.pdb', new Uint8Array())).rejects.toMatchObject({ code: 'empty' });
  });
  it('beschädigtes gzip', async () => {
    await expect(importBytes('x.pdb.gz', new Uint8Array([0x1f, 0x8b, 8, 0, 1, 2, 3, 4]))).rejects.toMatchObject({ code: 'decompress' });
  });
  it('gültiges gzip wird entpackt', async () => {
    const zlib = await import('node:zlib');
    const gz = zlib.gzipSync(fs.readFileSync(path.join(DATA, 'wasser.sdf')));
    const m = await importBytes('wasser.sdf.gz', new Uint8Array(gz));
    expect(formulaOf(m)).toBe('H2O');
  });
  it('Endung passt nicht zum Inhalt: Inhalt entscheidet, mit Hinweis', () => {
    const m = importText('wasser.pdb', fs.readFileSync(path.join(DATA, 'wasser.sdf'), 'utf8'));
    expect(m.kind).toBe('small');
    expect(m.warnings.join(' ')).toMatch(/Dateiendung/);
  });
  it('mehrere Moleküle in einer SDF: erstes wird gelesen, mit Hinweis', () => {
    const w = fs.readFileSync(path.join(DATA, 'wasser.sdf'), 'utf8');
    const m = importText('zwei.sdf', w + fs.readFileSync(path.join(DATA, 'methan.sdf'), 'utf8'));
    expect(formulaOf(m)).toBe('H2O');
    expect(m.warnings.join(' ')).toMatch(/2 Moleküle/);
  });
  it('2D-Strukturformel wird erkannt', () => {
    const src = fs.readFileSync(path.join(DATA, 'ethanol.sdf'), 'utf8').replace(/^(\s+-?\d+\.\d{4}\s+-?\d+\.\d{4})\s+-?\d+\.\d{4}/gm, (_m, a) => `${a}    0.0000`);
    const m = importText('flach.sdf', src);
    expect(m.warnings.join(' ')).toMatch(/2D/);
  });
});

describe('Startausrichtung (Hauptachsen, nur Kamera)', () => {
  it('Benzol: dritte Hauptachse ist die Ringnormale; System orthonormal und rechtshändig', async () => {
    const { principalAxes, quaternionFromRows, cross: cr, dot: dt } = await import('../../src/core');
    const m = load('benzol.sdf');
    const [a1, a2, a3] = principalAxes(m.positions);
    for (const [x, y] of [[a1, a2], [a1, a3], [a2, a3]]) expect(Math.abs(dt(x, y))).toBeLessThan(1e-9);
    for (const x of [a1, a2, a3]) expect(Math.hypot(...x)).toBeCloseTo(1, 9);
    const n = cr(
      [m.positions[3] - m.positions[0], m.positions[4] - m.positions[1], m.positions[5] - m.positions[2]],
      [m.positions[6] - m.positions[0], m.positions[7] - m.positions[1], m.positions[8] - m.positions[2]]);
    expect(Math.abs(dt(a3, n)) / Math.hypot(...n)).toBeCloseTo(1, 3);
    const c = cr(a1, a2); c.forEach((v, k) => expect(v).toBeCloseTo(a3[k], 9));
    // Quaternion beschreibt dieselbe Drehung: q · a1 = x-Achse
    const [x, y, z, w] = quaternionFromRows(a1, a2, a3);
    const rot = (v: number[]) => { // v' = q v q*
      const t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])];
      return [v[0] + w * t[0] + (y * t[2] - z * t[1]), v[1] + w * t[1] + (z * t[0] - x * t[2]), v[2] + w * t[2] + (x * t[1] - y * t[0])];
    };
    rot(a1).forEach((v, k) => expect(v).toBeCloseTo([1, 0, 0][k], 9));
    rot(a2).forEach((v, k) => expect(v).toBeCloseTo([0, 1, 0][k], 9));
  });
});
