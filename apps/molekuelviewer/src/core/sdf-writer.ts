/**
 * Schreibt ein kleines Molekül als MDL-Molfile für die Rendering-Engine.
 * Die Atomreihenfolge entspricht exakt der des Cores, damit Koordinatenfelder
 * (Transformationen) und Atomindizes (Auswahl) eindeutig zugeordnet bleiben.
 *
 * Format: V2000, solange Atom- und Bindungszahl in dessen dreistellige Felder passen (≤ 999),
 * sonst V3000. Damit deckt der Writer die gesamte Importgrenze des Cores (LIMITS.maxSmallAtoms) ab.
 *
 * aromaticStyle:
 *  - 'kekule': aromatische Bindungen als Grenzformel (Einfach-/Doppelbindungen im Wechsel)
 *  - 'ring':   aromatische Bindungen als Einfachbindungen; die Delokalisierung zeichnet der
 *              Renderer separat als Kreis im Ring.
 */
import type { Molecule } from './molecule';

export type AromaticStyle = 'kekule' | 'ring';

/** Größte Atom- bzw. Bindungszahl, die im V2000-Format darstellbar ist. */
export const V2000_LIMIT = 999;

const fx = (v: number) => v.toFixed(4).padStart(10);
const i3 = (v: number) => String(v).padStart(3);

export function writeMolfile(m: Molecule, positions: ArrayLike<number>, aromaticStyle: AromaticStyle): string {
  if (m.kind !== 'small') throw new Error('writeMolfile: nur für kleine Moleküle');
  if (positions.length !== m.atoms.length * 3) throw new Error('writeMolfile: Koordinatenfeld passt nicht zum Molekül');
  const order = (b: Molecule['bonds'][number]) => (b.aromatic && aromaticStyle === 'ring' ? 1 : b.order);
  const name = m.name.replace(/[\r\n]/g, ' ').slice(0, 80);
  if (m.atoms.length > V2000_LIMIT || m.bonds.length > V2000_LIMIT) return writeV3000(m, positions, order, name);
  const out: string[] = [];
  out.push(name);
  out.push('  SiVex   0000000000' + '3D');
  out.push('');
  out.push(`${i3(m.atoms.length)}${i3(m.bonds.length)}  0  0  0  0  0  0  0  0999 V2000`);
  m.atoms.forEach((a, i) => {
    out.push(`${fx(positions[3 * i])}${fx(positions[3 * i + 1])}${fx(positions[3 * i + 2])} ${a.element.padEnd(3)} 0  0  0  0  0  0  0  0  0  0  0  0`);
  });
  for (const b of m.bonds) out.push(`${i3(b.a + 1)}${i3(b.b + 1)}${i3(order(b))}  0`);
  const charged = m.atoms.map((a, i) => [i + 1, a.charge] as const).filter(([, q]) => q !== 0);
  for (let k = 0; k < charged.length; k += 8) {
    const part = charged.slice(k, k + 8);
    out.push(`M  CHG${i3(part.length)}${part.map(([i, q]) => ` ${i3(i)} ${i3(q)}`).join('')}`);
  }
  out.push('M  END');
  out.push('$$$$');
  return out.join('\n') + '\n';
}

/** V3000: Felder durch genau ein Leerzeichen getrennt (so liest NGL die Zeilen). */
function writeV3000(m: Molecule, positions: ArrayLike<number>, order: (b: Molecule['bonds'][number]) => number, name: string): string {
  const f = (v: number) => v.toFixed(4);
  const out: string[] = [name, '  SiVex   00000000003D', '', '  0  0  0     0  0            999 V3000'];
  out.push('M  V30 BEGIN CTAB');
  out.push(`M  V30 COUNTS ${m.atoms.length} ${m.bonds.length} 0 0 0`);
  out.push('M  V30 BEGIN ATOM');
  m.atoms.forEach((a, i) => {
    out.push(`M  V30 ${i + 1} ${a.element} ${f(positions[3 * i])} ${f(positions[3 * i + 1])} ${f(positions[3 * i + 2])} 0${a.charge ? ` CHG=${a.charge}` : ''}`);
  });
  out.push('M  V30 END ATOM');
  if (m.bonds.length) {
    out.push('M  V30 BEGIN BOND');
    m.bonds.forEach((b, k) => out.push(`M  V30 ${k + 1} ${order(b)} ${b.a + 1} ${b.b + 1}`));
    out.push('M  V30 END BOND');
  }
  out.push('M  V30 END CTAB', 'M  END', '$$$$');
  return out.join('\n') + '\n';
}
