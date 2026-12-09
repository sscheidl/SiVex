/**
 * MDL-Molfile (.mol) und SD-Datei (.sdf), Varianten V2000 und V3000.
 * - Mehrere Moleküle in einer SD-Datei: das erste wird gelesen (Hinweis).
 * - Bindungstyp 4 („aromatisch“) wird zu einer Kekulé-Grenzformel umgerechnet.
 * - Abfrage-Bindungstypen 5–8 (Query) werden als Einfachbindung gelesen (Hinweis).
 * - Ladungen aus dem Atomblock (V2000-Ladungscode) und aus „M  CHG“-Zeilen.
 */
import { ImportError, parseError } from '../errors';
import { normalizeSymbol } from '../elements';
import type { BondOrder } from '../molecule';
import type { RawBond } from '../perception';
import type { SmallParse } from './types';

const V2000_CHARGE: Record<number, number> = { 1: 3, 2: 2, 3: 1, 5: -1, 6: -2, 7: -3 };

function num(s: string, line: number, what: string): number {
  const v = Number(s.trim());
  if (s.trim() === '' || !Number.isFinite(v)) throw parseError('eine MOL/SDF-Datei', line, `${what} „${s.trim()}“ ist keine Zahl`);
  return v;
}

export function parseMolfile(text: string): SmallParse {
  const all = text.replace(/\r\n?/g, '\n').split('\n');
  const warnings: string[] = [];
  const recordEnd = all.findIndex((l) => l.startsWith('$$$$'));
  const records = all.join('\n').split(/^\$\$\$\$[^\n]*$/m).filter((r) => r.trim()).length;
  if (records > 1) warnings.push(`Die SD-Datei enthält ${records} Moleküle; angezeigt wird nur das erste.`);
  const lines = recordEnd >= 0 ? all.slice(0, recordEnd) : all;
  if (lines.length < 4) throw parseError('eine MOL/SDF-Datei', null, 'Kopfbereich unvollständig');
  const name = lines[0].trim();
  const counts = lines[3];
  if (/V3000/.test(counts)) return parseV3000(lines, name, warnings);
  const nAtoms = num(counts.slice(0, 3), 4, 'Atomzahl');
  const nBonds = num(counts.slice(3, 6), 4, 'Bindungszahl');
  if (lines.length < 4 + nAtoms + nBonds) throw parseError('eine MOL/SDF-Datei', null, `Es fehlen Atom- oder Bindungszeilen (erwartet ${nAtoms} Atome, ${nBonds} Bindungen).`);
  const elements: string[] = [], charges: number[] = [], positions: number[] = [], names: string[] = [];
  for (let i = 0; i < nAtoms; i++) {
    const l = lines[4 + i];
    const ln = 5 + i;
    // Spalten nach CTfile-Spezifikation; Rückfall auf Leerzeichen-Trennung bei unsauber formatierten Dateien
    let x: number, y: number, z: number, sym: string, chg = 0;
    if (l.length >= 34 && /^[\s\d.+-]{30}/.test(l.slice(0, 30))) {
      x = num(l.slice(0, 10), ln, 'x'); y = num(l.slice(10, 20), ln, 'y'); z = num(l.slice(20, 30), ln, 'z');
      sym = l.slice(31, 34).trim();
      const code = parseInt(l.slice(36, 39), 10);
      if (Number.isFinite(code)) chg = V2000_CHARGE[code] ?? 0;
    } else {
      const t = l.trim().split(/\s+/);
      if (t.length < 4) throw parseError('eine MOL/SDF-Datei', ln, 'Atomzeile unvollständig');
      x = num(t[0], ln, 'x'); y = num(t[1], ln, 'y'); z = num(t[2], ln, 'z'); sym = t[3];
    }
    const el = normalizeSymbol(sym);
    if (!el) throw new ImportError('parse', `Unbekanntes Element „${sym}“ in Zeile ${ln}.`, 'Pseudoatome (R, A, Q, *) und Abfrageatome werden nicht unterstützt.');
    elements.push(el); charges.push(chg); positions.push(x, y, z); names.push('');
  }
  const bonds: RawBond[] = [];
  let query = 0;
  for (let i = 0; i < nBonds; i++) {
    const l = lines[4 + nAtoms + i];
    const ln = 5 + nAtoms + i;
    let a: number, b: number, t: number;
    if (l.length >= 9 && /^[\s\d]{9}/.test(l.slice(0, 9))) {
      a = num(l.slice(0, 3), ln, 'Atomnummer'); b = num(l.slice(3, 6), ln, 'Atomnummer'); t = num(l.slice(6, 9), ln, 'Bindungstyp');
    } else {
      const tok = l.trim().split(/\s+/);
      a = num(tok[0] ?? '', ln, 'Atomnummer'); b = num(tok[1] ?? '', ln, 'Atomnummer'); t = num(tok[2] ?? '', ln, 'Bindungstyp');
    }
    if (a < 1 || b < 1 || a > nAtoms || b > nAtoms || a === b) throw parseError('eine MOL/SDF-Datei', ln, `Bindung verweist auf ungültige Atome (${a}–${b})`);
    let order: BondOrder = 1, aromatic = false;
    if (t === 2) order = 2; else if (t === 3) order = 3; else if (t === 4) aromatic = true; else if (t !== 1) query++;
    bonds.push({ a: a - 1, b: b - 1, order, aromatic });
  }
  if (query) warnings.push(`${query} Abfrage-Bindung(en) (Typ 5–8) wurden als Einfachbindung gelesen.`);
  // Eigenschaftsblock: M  CHG überschreibt die Ladungen des Atomblocks
  let sawChg = false;
  for (let i = 4 + nAtoms + nBonds; i < lines.length; i++) {
    const l = lines[i];
    if (l.startsWith('M  END')) break;
    if (l.startsWith('M  CHG')) {
      if (!sawChg) { charges.fill(0); sawChg = true; }
      const t = l.slice(6).trim().split(/\s+/).map(Number);
      for (let k = 1; k + 1 < t.length; k += 2) if (t[k] >= 1 && t[k] <= nAtoms) charges[t[k] - 1] = t[k + 1];
    }
  }
  return { name, elements, charges, positions, names, bonds, warnings, bondsFromFile: true };
}

function parseV3000(lines: string[], name: string, warnings: string[]): SmallParse {
  const fail = (detail: string) => parseError('eine MOL/SDF-Datei (V3000)', null, detail);
  // Fortsetzungszeilen („-“ am Zeilenende) zusammenfügen
  const v: string[] = [];
  let buf = '';
  for (const l of lines) {
    if (!l.startsWith('M  V30 ')) { if (buf) { v.push(buf); buf = ''; } continue; }
    const body = l.slice(7);
    if (body.endsWith('-')) buf += body.slice(0, -1); else { v.push(buf + body); buf = ''; }
  }
  if (buf) throw fail('Fortsetzungszeile ohne Ende');
  const elements: string[] = [], charges: number[] = [], positions: number[] = [], names: string[] = [];
  const idMap = new Map<number, number>();
  const bonds: RawBond[] = [];
  let mode = '';
  let counts: [number, number] | null = null;
  const seen = { ctabBegin: false, ctabEnd: false, atomEnd: false, bondBegin: false, bondEnd: false };
  let query = 0;
  for (const l of v) {
    const t = l.trim().split(/\s+/);
    if (t[0] === 'BEGIN') {
      if (t[1] === 'CTAB') seen.ctabBegin = true;
      if (t[1] === 'BOND') seen.bondBegin = true;
      mode = t[1];
      continue;
    }
    if (t[0] === 'END') {
      if (t[1] === 'CTAB') seen.ctabEnd = true;
      if (t[1] === 'ATOM') seen.atomEnd = true;
      if (t[1] === 'BOND') seen.bondEnd = true;
      mode = '';
      continue;
    }
    if (t[0] === 'COUNTS') {
      const na = Number(t[1]), nb = Number(t[2]);
      if (!Number.isInteger(na) || !Number.isInteger(nb) || na < 0 || nb < 0) throw fail('COUNTS-Zeile ungültig');
      counts = [na, nb];
      continue;
    }
    if (mode === 'ATOM') {
      const id = Number(t[0]);
      if (!Number.isInteger(id) || id < 1) throw fail(`Atomnummer „${t[0]}“ ungültig`);
      if (idMap.has(id)) throw fail(`Atomnummer ${id} doppelt vergeben`);
      const el = normalizeSymbol(t[1] ?? '');
      if (!el) throw new ImportError('parse', `Unbekanntes Element „${t[1] ?? ''}“ (V3000-Atom ${id}).`, 'Pseudo- und Abfrageatome werden nicht unterstützt.');
      const x = num3(t[2]), y = num3(t[3]), z = num3(t[4]);
      if (![x, y, z].every(Number.isFinite)) throw fail(`Koordinaten von Atom ${id} ungültig`);
      const chg = t.find((s) => s.startsWith('CHG='));
      const q = chg ? Number(chg.slice(4)) : 0;
      if (!Number.isInteger(q)) throw fail(`Ladung von Atom ${id} ungültig`);
      idMap.set(id, elements.length);
      elements.push(el); charges.push(q); positions.push(x, y, z); names.push('');
    } else if (mode === 'BOND') {
      const type = Number(t[1]);
      const a = idMap.get(Number(t[2])), b = idMap.get(Number(t[3]));
      if (!Number.isInteger(type) || type < 1 || type > 10) throw fail(`Bindung ${t[0]}: Bindungstyp „${t[1]}“ ungültig`);
      if (a === undefined || b === undefined || a === b) throw fail(`Bindung ${t[0]} verweist auf ein unbekanntes Atom`);
      if (type > 4) query++;
      bonds.push({ a, b, order: type === 2 ? 2 : type === 3 ? 3 : 1, aromatic: type === 4 });
    }
  }
  if (!seen.ctabBegin || !seen.ctabEnd) throw fail('Block BEGIN/END CTAB fehlt oder ist unvollständig');
  if (!counts) throw fail('COUNTS-Zeile fehlt');
  if (!seen.atomEnd) throw fail('Atomblock nicht abgeschlossen (END ATOM fehlt)');
  if (seen.bondBegin && !seen.bondEnd) throw fail('Bindungsblock nicht abgeschlossen (END BOND fehlt)');
  if (elements.length !== counts[0]) throw fail(`COUNTS nennt ${counts[0]} Atome, gefunden wurden ${elements.length}`);
  if (bonds.length !== counts[1]) throw fail(`COUNTS nennt ${counts[1]} Bindungen, gefunden wurden ${bonds.length}`);
  if (query) warnings.push(`${query} Abfrage-Bindung(en) (Typ 5–10) wurden als Einfachbindung gelesen.`);
  return { name, elements, charges, positions, names, bonds, warnings, bondsFromFile: true };
}

/** Zahl aus einem Token; fehlende oder leere Felder ergeben NaN statt 0. */
function num3(s: string | undefined): number {
  return s === undefined || s.trim() === '' ? NaN : Number(s);
}
