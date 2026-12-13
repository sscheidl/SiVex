/**
 * Bindungs-, Ring- und Aromatenerkennung für kleine Moleküle.
 *
 * - perceiveBonds: Bindungen aus Abständen (nur für Formate ohne Bindungsangaben, z. B. XYZ).
 *   Kriterium: 0,4 Å < d < r_kov(A) + r_kov(B) + 0,45 Å (Kovalenzradien nach Cordero 2008).
 *   Bindungsordnungen lassen sich so nicht sicher bestimmen; alle Bindungen werden einfach.
 * - findRings: kleinste Ringe bis Größe 8 (je Bindung der kürzeste Ring durch diese Bindung).
 * - perceiveAromaticRings: Sechsringe aus C/N mit vollständig konjugiertem Kekulé-Muster
 *   (benzoide Aromaten wie Benzol, Phenol, Pyridin, Naphthalin). Fünfringe (Pyrrol, Furan,
 *   Imidazol) und Ringe mit exocyclischen C=O-Gruppen werden bewusst nicht als aromatisch
 *   markiert, sondern in ihrer Kekulé-Grenzformel gezeigt (dokumentierte Einschränkung).
 * - kekulize: wandelt als aromatisch gekennzeichnete Bindungen (SDF-Typ 4, MOL2 „ar“) in eine
 *   gültige Grenzformel mit Einfach- und Doppelbindungen um.
 */
import { covalentRadius } from './elements';
import type { BondOrder } from './molecule';

export interface RawBond { a: number; b: number; order: BondOrder; aromatic: boolean }

export function perceiveBonds(elements: readonly string[], p: ArrayLike<number>, tolerance = 0.45): RawBond[] {
  const n = elements.length;
  const radii = elements.map((e) => covalentRadius(e));
  const maxR = Math.max(0.5, ...radii);
  const cell = 2 * maxR + tolerance;
  const grid = new Map<string, number[]>();
  const key = (x: number, y: number, z: number) => `${x},${y},${z}`;
  for (let i = 0; i < n; i++) {
    const k = key(Math.floor(p[3 * i] / cell), Math.floor(p[3 * i + 1] / cell), Math.floor(p[3 * i + 2] / cell));
    const list = grid.get(k);
    if (list) list.push(i); else grid.set(k, [i]);
  }
  const bonds: RawBond[] = [];
  for (let i = 0; i < n; i++) {
    const cx = Math.floor(p[3 * i] / cell), cy = Math.floor(p[3 * i + 1] / cell), cz = Math.floor(p[3 * i + 2] / cell);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
      const list = grid.get(key(cx + dx, cy + dy, cz + dz));
      if (!list) continue;
      for (const j of list) {
        if (j <= i) continue;
        const d = Math.hypot(p[3 * i] - p[3 * j], p[3 * i + 1] - p[3 * j + 1], p[3 * i + 2] - p[3 * j + 2]);
        // Keine H–H-Bindung außer im H2-Molekül selbst
        if (elements[i] === 'H' && elements[j] === 'H' && n > 2) continue;
        if (d > 0.4 && d < radii[i] + radii[j] + tolerance) bonds.push({ a: i, b: j, order: 1, aromatic: false });
      }
    }
  }
  return bonds;
}

function adjacency(n: number, bonds: readonly { a: number; b: number }[]): number[][] {
  const adj: number[][] = Array.from({ length: n }, () => []);
  for (const b of bonds) { adj[b.a].push(b.b); adj[b.b].push(b.a); }
  return adj;
}

/** Kleinste Ringe (als Atomlisten in Ringreihenfolge), höchstens maxSize Atome. */
export function findRings(n: number, bonds: readonly { a: number; b: number }[], maxSize = 8): number[][] {
  const adj = adjacency(n, bonds);
  const seen = new Set<string>();
  const rings: number[][] = [];
  for (const bond of bonds) {
    // Kürzester Weg von b nach a ohne die Bindung a–b selbst
    const prev = new Map<number, number>([[bond.b, -1]]);
    const queue = [bond.b];
    let found = false;
    while (queue.length && !found) {
      const v = queue.shift()!;
      for (const w of adj[v]) {
        if (v === bond.b && w === bond.a) continue;
        if (prev.has(w)) continue;
        prev.set(w, v);
        if (w === bond.a) { found = true; break; }
        queue.push(w);
      }
    }
    if (!found) continue;
    const path: number[] = [];
    for (let v = bond.a; v !== -1; v = prev.get(v)!) path.push(v);
    if (path.length > maxSize) continue;
    const id = [...path].sort((x, y) => x - y).join('-');
    if (!seen.has(id)) { seen.add(id); rings.push(path); }
  }
  return rings;
}

function bondIndex(bonds: readonly RawBond[]): Map<string, RawBond> {
  const m = new Map<string, RawBond>();
  for (const b of bonds) m.set(b.a < b.b ? `${b.a}-${b.b}` : `${b.b}-${b.a}`, b);
  return m;
}
const bkey = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);

/** Benzoide aromatische Sechsringe in einer Kekulé-Struktur (siehe Modulbeschreibung). */
export function perceiveAromaticRings(elements: readonly string[], bonds: readonly RawBond[]): number[][] {
  const rings = findRings(elements.length, bonds, 6).filter((r) => r.length === 6 && r.every((i) => elements[i] === 'C' || elements[i] === 'N'));
  const index = bondIndex(bonds);
  const doubleOf = new Map<number, number[]>();
  for (const b of bonds) {
    if (b.order !== 2) continue;
    (doubleOf.get(b.a) ?? doubleOf.set(b.a, []).get(b.a)!).push(b.b);
    (doubleOf.get(b.b) ?? doubleOf.set(b.b, []).get(b.b)!).push(b.a);
  }
  const aromatic: number[][] = [];
  const aromaticAtoms = new Set<number>();
  let changed = true;
  while (changed) {
    changed = false;
    for (const ring of rings) {
      if (aromatic.includes(ring)) continue;
      const inRing = new Set(ring);
      // Alle Ringbindungen sind Einfach- oder Doppelbindungen
      let ok = true;
      for (let k = 0; k < 6 && ok; k++) {
        const b = index.get(bkey(ring[k], ring[(k + 1) % 6]));
        if (!b || b.order === 3) ok = false;
      }
      // Jedes Ringatom trägt genau eine Doppelbindung, und zwar innerhalb dieses Rings
      // oder innerhalb eines bereits als aromatisch erkannten, anellierten Rings.
      for (const i of ring) {
        if (!ok) break;
        const partners = doubleOf.get(i) ?? [];
        if (partners.length !== 1) { ok = false; break; }
        const j = partners[0];
        if (!inRing.has(j) && !aromaticAtoms.has(j)) ok = false;
        if (!inRing.has(j) && aromaticAtoms.has(j) && !aromaticAtoms.has(i)) ok = false;
      }
      if (ok) {
        aromatic.push(ring);
        ring.forEach((i) => aromaticAtoms.add(i));
        changed = true;
      }
    }
  }
  return aromatic;
}

/**
 * Kekulisierung: verteilt Doppelbindungen auf die als aromatisch markierten Bindungen.
 * Ein aromatisches Atom braucht genau eine Doppelbindung, wenn es noch eine freie Valenz hat
 * (C mit höchstens 3 Nachbarn, N mit 2 Nachbarn bzw. N⁺ mit 3 Nachbarn); O, S, NH- und
 * dreibindiger Stickstoff (Pyrrol-Typ) erhalten keine. Rücksetzsuche, für kleine Moleküle geeignet.
 * Gibt false zurück, wenn keine gültige Grenzformel existiert; die Bindungen bleiben dann einfach.
 */
export function kekulize(elements: readonly string[], charges: readonly number[], bonds: RawBond[]): boolean {
  const arom = bonds.filter((b) => b.aromatic);
  if (!arom.length) return true;
  const degree = new Array(elements.length).fill(0);
  for (const b of bonds) { degree[b.a]++; degree[b.b]++; }
  const atoms = new Set<number>();
  arom.forEach((b) => { atoms.add(b.a); atoms.add(b.b); });
  const needs = new Set<number>();
  // Atome mit bereits vorhandener expliziter Doppelbindung außerhalb des aromatischen Systems
  const hasDouble = new Set<number>();
  for (const b of bonds) if (!b.aromatic && b.order === 2) { hasDouble.add(b.a); hasDouble.add(b.b); }
  for (const i of atoms) {
    if (hasDouble.has(i)) continue;
    const e = elements[i], q = charges[i] ?? 0;
    if (e === 'C' && degree[i] <= 3 && q === 0) needs.add(i);
    else if (e === 'N' && ((degree[i] === 2 && q === 0) || (degree[i] === 3 && q === 1))) needs.add(i);
    else if ((e === 'B' || e === 'P' || e === 'As' || e === 'Se') && degree[i] === 2 && q === 0) needs.add(i);
  }
  for (const b of arom) b.order = 1;
  const candidates = arom.filter((b) => needs.has(b.a) && needs.has(b.b));
  const order = [...needs].sort((x, y) => x - y);
  const matched = new Set<number>();
  const byAtom = new Map<number, RawBond[]>();
  for (const b of candidates) {
    (byAtom.get(b.a) ?? byAtom.set(b.a, []).get(b.a)!).push(b);
    (byAtom.get(b.b) ?? byAtom.set(b.b, []).get(b.b)!).push(b);
  }
  let steps = 0;
  const solve = (k: number): boolean => {
    if (++steps > 200000) return false;
    while (k < order.length && matched.has(order[k])) k++;
    if (k === order.length) return true;
    const i = order[k];
    for (const b of byAtom.get(i) ?? []) {
      const j = b.a === i ? b.b : b.a;
      if (matched.has(j)) continue;
      matched.add(i); matched.add(j); b.order = 2;
      if (solve(k + 1)) return true;
      matched.delete(i); matched.delete(j); b.order = 1;
    }
    return false;
  };
  const ok = solve(0);
  if (!ok) for (const b of arom) b.order = 1;
  return ok;
}
