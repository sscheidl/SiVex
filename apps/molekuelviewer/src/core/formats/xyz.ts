/**
 * XYZ-Format: Atomzahl, Kommentarzeile, je Atom „Element x y z“ (Angström).
 * Mehrere Bilder (Trajektorie): nur das erste wird gelesen (Hinweis).
 * Elemente dürfen auch als Ordnungszahl angegeben sein. XYZ enthält keine Bindungen:
 * Sie werden aus Abständen ermittelt, Bindungsordnungen bleiben unbekannt (alle einfach, Hinweis).
 */
import { ImportError, parseError } from '../errors';
import { normalizeSymbol } from '../elements';
import { perceiveBonds } from '../perception';
import type { SmallParse } from './types';

const SYMBOLS_BY_Z = 'H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr'.split(' ');

export function parseXyz(text: string): SmallParse {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  let start = 0;
  while (start < lines.length && !lines[start].trim()) start++;
  const n = Number(lines[start]?.trim());
  if (!Number.isInteger(n) || n <= 0) throw parseError('eine XYZ-Datei', start + 1, 'Die erste Zeile muss die Atomzahl enthalten');
  const name = (lines[start + 1] ?? '').trim();
  const elements: string[] = [], positions: number[] = [];
  for (let i = 0; i < n; i++) {
    const ln = start + 3 + i;
    const l = lines[start + 2 + i];
    if (l === undefined || !l.trim()) throw parseError('eine XYZ-Datei', ln, `Es fehlen Atomzeilen (erwartet ${n})`);
    const t = l.trim().split(/\s+/);
    if (t.length < 4) throw parseError('eine XYZ-Datei', ln, 'Atomzeile braucht Element und drei Koordinaten');
    const sym = /^\d+$/.test(t[0]) ? SYMBOLS_BY_Z[Number(t[0]) - 1] : t[0].replace(/\d+$/, '');
    const el = sym ? normalizeSymbol(sym) : undefined;
    if (!el) throw new ImportError('parse', `Unbekanntes Element „${t[0]}“ in Zeile ${ln}.`);
    const x = Number(t[1]), y = Number(t[2]), z = Number(t[3]);
    if (![x, y, z].every(Number.isFinite)) throw parseError('eine XYZ-Datei', ln, 'Koordinate ist keine Zahl');
    elements.push(el); positions.push(x, y, z);
  }
  const warnings = ['XYZ-Dateien enthalten keine Bindungen. Bindungen wurden aus den Atomabständen ermittelt; Mehrfachbindungen sind nicht erkennbar und werden als Einfachbindungen gezeigt.'];
  const rest = lines.slice(start + 2 + n).filter((l) => l.trim());
  if (rest.length) warnings.push('Die XYZ-Datei enthält weitere Bilder; angezeigt wird nur das erste.');
  const bonds = perceiveBonds(elements, positions);
  return { name, elements, charges: elements.map(() => 0), names: elements.map(() => ''), positions, bonds, warnings, bondsFromFile: false };
}
