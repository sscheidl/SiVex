/**
 * Schreibt ein kleines Molekül als MDL-Molfile V2000 für die Rendering-Engine.
 * Die Atomreihenfolge entspricht exakt der des Cores, damit Koordinatenfelder
 * (Transformationen) und Atomindizes (Auswahl) eindeutig zugeordnet bleiben.
 *
 * aromaticStyle:
 *  - 'kekule': aromatische Bindungen als Grenzformel (Einfach-/Doppelbindungen im Wechsel)
 *  - 'ring':   aromatische Bindungen als Einfachbindungen; die Delokalisierung zeichnet der
 *              Renderer separat als Kreis im Ring.
 */
import type { Molecule } from './molecule';

export type AromaticStyle = 'kekule' | 'ring';

const fx = (v: number) => v.toFixed(4).padStart(10);
const i3 = (v: number) => String(v).padStart(3);

export function writeMolfile(m: Molecule, positions: ArrayLike<number>, aromaticStyle: AromaticStyle): string {
  if (m.kind !== 'small') throw new Error('writeMolfile: nur für kleine Moleküle');
  if (m.atoms.length > 999 || m.bonds.length > 999) throw new Error('writeMolfile: V2000 erlaubt höchstens 999 Atome und Bindungen');
  const out: string[] = [];
  out.push(m.name.replace(/[\r\n]/g, ' ').slice(0, 80));
  out.push('  SiVex   0000000000' + '3D');
  out.push('');
  out.push(`${i3(m.atoms.length)}${i3(m.bonds.length)}  0  0  0  0  0  0  0  0999 V2000`);
  m.atoms.forEach((a, i) => {
    out.push(`${fx(positions[3 * i])}${fx(positions[3 * i + 1])}${fx(positions[3 * i + 2])} ${a.element.padEnd(3)} 0  0  0  0  0  0  0  0  0  0  0  0`);
  });
  for (const b of m.bonds) {
    const order = b.aromatic && aromaticStyle === 'ring' ? 1 : b.order;
    out.push(`${i3(b.a + 1)}${i3(b.b + 1)}${i3(order)}  0`);
  }
  const charged = m.atoms.map((a, i) => [i + 1, a.charge] as const).filter(([, q]) => q !== 0);
  for (let k = 0; k < charged.length; k += 8) {
    const part = charged.slice(k, k + 8);
    out.push(`M  CHG${i3(part.length)}${part.map(([i, q]) => ` ${i3(i)} ${i3(q)}`).join('')}`);
  }
  out.push('M  END');
  out.push('$$$$');
  return out.join('\n') + '\n';
}
