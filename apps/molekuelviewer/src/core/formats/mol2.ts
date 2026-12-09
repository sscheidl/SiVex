/**
 * Tripos MOL2. Gelesen werden die Abschnitte MOLECULE, ATOM und BOND des ersten Moleküls.
 * Element aus dem SYBYL-Atomtyp (Teil vor dem Punkt, z. B. „C.ar“ → C); bei Typen ohne
 * Elementbezug (Du, LP, Any) wird der Atomname herangezogen.
 * Bindungstypen: 1, 2, 3; „ar“ → aromatisch (anschließend kekulisiert); „am“ (Amid) → 1;
 * „du“, „un“ → 1 (Hinweis); „nc“ (nicht verbunden) → keine Bindung.
 * Partialladungen aus MOL2 werden nicht als Formalladungen übernommen.
 */
import { ImportError, parseError } from '../errors';
import { normalizeSymbol } from '../elements';
import type { RawBond } from '../perception';
import type { SmallParse } from './types';

export function parseMol2(text: string): SmallParse {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const warnings: string[] = [];
  const sections: Record<string, Array<[number, string]>> = {};
  let current = '';
  let molecules = 0;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (l.startsWith('#') || !l.trim()) continue;
    const m = /^@<TRIPOS>(\w+)/.exec(l.trim());
    if (m) {
      current = m[1].toUpperCase();
      if (current === 'MOLECULE') molecules++;
      if (molecules > 1) break;
      sections[current] ??= [];
      continue;
    }
    if (current) sections[current].push([i + 1, l]);
  }
  if (molecules > 1) warnings.push('Die MOL2-Datei enthält mehrere Moleküle; angezeigt wird nur das erste.');
  const mol = sections.MOLECULE ?? [];
  const atomLines = sections.ATOM ?? [];
  if (!atomLines.length) throw parseError('eine MOL2-Datei', null, 'Abschnitt @<TRIPOS>ATOM fehlt oder ist leer');
  const name = mol[0]?.[1].trim() ?? '';
  const elements: string[] = [], charges: number[] = [], positions: number[] = [], names: string[] = [];
  const idMap = new Map<number, number>();
  for (const [ln, l] of atomLines) {
    const t = l.trim().split(/\s+/);
    if (t.length < 6) throw parseError('eine MOL2-Datei', ln, 'Atomzeile unvollständig');
    const [id, aname, xs, ys, zs, type] = t;
    const x = Number(xs), y = Number(ys), z = Number(zs);
    if (![x, y, z].every(Number.isFinite)) throw parseError('eine MOL2-Datei', ln, 'Koordinate ist keine Zahl');
    let el = normalizeSymbol(type.split('.')[0]);
    if (!el) el = normalizeSymbol(aname.replace(/[^A-Za-z]/g, '').slice(0, 2)) ?? normalizeSymbol(aname.replace(/[^A-Za-z]/g, '').slice(0, 1));
    if (!el) throw new ImportError('parse', `Atomtyp „${type}“ (Zeile ${ln}) ist keinem Element zuzuordnen.`, 'Dummy-Atome und freie Elektronenpaare werden nicht unterstützt.');
    idMap.set(Number(id), elements.length);
    elements.push(el); charges.push(0); positions.push(x, y, z); names.push(aname);
  }
  const bonds: RawBond[] = [];
  let unknown = 0;
  for (const [ln, l] of sections.BOND ?? []) {
    const t = l.trim().split(/\s+/);
    if (t.length < 4) throw parseError('eine MOL2-Datei', ln, 'Bindungszeile unvollständig');
    const a = idMap.get(Number(t[1])), b = idMap.get(Number(t[2]));
    if (a === undefined || b === undefined) throw parseError('eine MOL2-Datei', ln, 'Bindung verweist auf ein unbekanntes Atom');
    const type = t[3].toLowerCase();
    if (type === 'nc') continue;
    if (type === 'du' || type === 'un') unknown++;
    bonds.push({ a, b, order: type === '2' ? 2 : type === '3' ? 3 : 1, aromatic: type === 'ar' });
  }
  if (unknown) warnings.push(`${unknown} Bindung(en) ohne bekannten Typ wurden als Einfachbindung gelesen.`);
  return { name, elements, charges, positions, names, bonds, warnings, bondsFromFile: true };
}
