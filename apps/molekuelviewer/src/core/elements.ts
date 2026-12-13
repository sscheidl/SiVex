/**
 * Elementdaten des Molecular Core.
 *
 * Van-der-Waals-Radien (Angström): Bondi (1964), J. Phys. Chem. 68, 441; Wasserstoff 1,10 Å nach
 * Rowland & Taylor (1996), J. Phys. Chem. 100, 7384; fehlende Hauptgruppenelemente ergänzt nach
 * Mantina et al. (2009), J. Phys. Chem. A 113, 5806. Es ist derselbe Datensatz wie in NGL 2.5.0
 * (src/structure/structure-constants.ts, VdwRadii); der Viewer übergibt NGL trotzdem ausdrücklich
 * diese Werte (radiusType "data"), damit Kalottenmodell und Tests auf einer einzigen Quelle beruhen.
 * Für Übergangsmetalle, Lanthanoide und Actinoide übernimmt die Tabelle die NGL-Werte, deren
 * Herkunft dort nicht je Element belegt ist (für Z >= 89 meist Platzhalter 2,0 Å). Für die
 * Schulmoleküle des Katalogs (H, C, N, O, P, S, Cl) gelten die oben belegten Bondi-Werte.
 *
 * Kovalenzradien (Angström): Cordero et al. (2008), Dalton Trans., 2832 (für C: sp3-Wert 0,76 Å);
 * nur für die Bindungserkennung bei Formaten ohne Bindungsangaben (XYZ) verwendet.
 *
 * Erzeugt aus den NGL-Tabellen; deutsche Elementnamen ergänzt.
 */
export interface ElementData { symbol: string; z: number; nameDe: string; vdw: number; covalent: number }

// [Symbol, deutscher Name, vdW-Radius, Kovalenzradius]
const TABLE: Array<[string, string, number, number]> = [
  ["H", "Wasserstoff", 1.1, 0.31],
  ["He", "Helium", 1.4, 0.28],
  ["Li", "Lithium", 1.81, 1.28],
  ["Be", "Beryllium", 1.53, 0.96],
  ["B", "Bor", 1.92, 0.84],
  ["C", "Kohlenstoff", 1.7, 0.76],
  ["N", "Stickstoff", 1.55, 0.71],
  ["O", "Sauerstoff", 1.52, 0.66],
  ["F", "Fluor", 1.47, 0.57],
  ["Ne", "Neon", 1.54, 0.58],
  ["Na", "Natrium", 2.27, 1.66],
  ["Mg", "Magnesium", 1.73, 1.41],
  ["Al", "Aluminium", 1.84, 1.21],
  ["Si", "Silicium", 2.1, 1.11],
  ["P", "Phosphor", 1.8, 1.07],
  ["S", "Schwefel", 1.8, 1.05],
  ["Cl", "Chlor", 1.75, 1.02],
  ["Ar", "Argon", 1.88, 1.06],
  ["K", "Kalium", 2.75, 2.03],
  ["Ca", "Calcium", 2.31, 1.76],
  ["Sc", "Scandium", 2.3, 1.7],
  ["Ti", "Titan", 2.15, 1.6],
  ["V", "Vanadium", 2.05, 1.53],
  ["Cr", "Chrom", 2.05, 1.39],
  ["Mn", "Mangan", 2.05, 1.39],
  ["Fe", "Eisen", 2.05, 1.32],
  ["Co", "Cobalt", 2, 1.26],
  ["Ni", "Nickel", 2, 1.24],
  ["Cu", "Kupfer", 2, 1.32],
  ["Zn", "Zink", 2.1, 1.22],
  ["Ga", "Gallium", 1.87, 1.22],
  ["Ge", "Germanium", 2.11, 1.2],
  ["As", "Arsen", 1.85, 1.19],
  ["Se", "Selen", 1.9, 1.2],
  ["Br", "Brom", 1.83, 1.2],
  ["Kr", "Krypton", 2.02, 1.16],
  ["Rb", "Rubidium", 3.03, 2.2],
  ["Sr", "Strontium", 2.49, 1.95],
  ["Y", "Yttrium", 2.4, 1.9],
  ["Zr", "Zirconium", 2.3, 1.75],
  ["Nb", "Niob", 2.15, 1.64],
  ["Mo", "Molybdän", 2.1, 1.54],
  ["Tc", "Technetium", 2.05, 1.47],
  ["Ru", "Ruthenium", 2.05, 1.46],
  ["Rh", "Rhodium", 2, 1.42],
  ["Pd", "Palladium", 2.05, 1.39],
  ["Ag", "Silber", 2.1, 1.45],
  ["Cd", "Cadmium", 2.2, 1.44],
  ["In", "Indium", 2.2, 1.42],
  ["Sn", "Zinn", 1.93, 1.39],
  ["Sb", "Antimon", 2.17, 1.39],
  ["Te", "Tellur", 2.06, 1.38],
  ["I", "Iod", 1.98, 1.39],
  ["Xe", "Xenon", 2.16, 1.4],
  ["Cs", "Caesium", 3.43, 2.44],
  ["Ba", "Barium", 2.68, 2.15],
  ["La", "La", 2.5, 2.07],
  ["Ce", "Ce", 2.48, 2.04],
  ["Pr", "Pr", 2.47, 2.03],
  ["Nd", "Nd", 2.45, 2.01],
  ["Pm", "Pm", 2.43, 1.99],
  ["Sm", "Sm", 2.42, 1.98],
  ["Eu", "Eu", 2.4, 1.98],
  ["Gd", "Gd", 2.38, 1.96],
  ["Tb", "Tb", 2.37, 1.94],
  ["Dy", "Dy", 2.35, 1.92],
  ["Ho", "Ho", 2.33, 1.92],
  ["Er", "Er", 2.32, 1.89],
  ["Tm", "Tm", 2.3, 1.9],
  ["Yb", "Yb", 2.28, 1.87],
  ["Lu", "Lu", 2.27, 1.87],
  ["Hf", "Hf", 2.25, 1.75],
  ["Ta", "Ta", 2.2, 1.7],
  ["W", "Wolfram", 2.1, 1.62],
  ["Re", "Re", 2.05, 1.51],
  ["Os", "Os", 2, 1.44],
  ["Ir", "Ir", 2, 1.41],
  ["Pt", "Platin", 2.05, 1.36],
  ["Au", "Gold", 2.1, 1.36],
  ["Hg", "Quecksilber", 2.05, 1.32],
  ["Tl", "Tl", 1.96, 1.45],
  ["Pb", "Blei", 2.02, 1.46],
  ["Bi", "Bismut", 2.07, 1.48],
  ["Po", "Po", 1.97, 1.4],
  ["At", "At", 2.02, 1.5],
  ["Rn", "Rn", 2.2, 1.5],
  ["Fr", "Fr", 3.48, 2.6],
  ["Ra", "Ra", 2.83, 2.21],
  ["Ac", "Ac", 2, 2.15],
  ["Th", "Th", 2.4, 2.06],
  ["Pa", "Pa", 2, 2],
  ["U", "Uran", 2.3, 1.96],
  ["Np", "Np", 2, 1.9],
  ["Pu", "Pu", 2, 1.87],
  ["Am", "Am", 2, 1.8],
  ["Cm", "Cm", 2, 1.69],
  ["Bk", "Bk", 2, 1.6],
  ["Cf", "Cf", 2, 1.6],
  ["Es", "Es", 2, 1.6],
  ["Fm", "Fm", 2, 1.6],
  ["Md", "Md", 2, 1.6],
  ["No", "No", 2, 1.6],
  ["Lr", "Lr", 2, 1.6],
];

const BY_SYMBOL = new Map<string, ElementData>();
TABLE.forEach(([symbol, nameDe, vdw, covalent], i) => {
  const z = i + 1;
  BY_SYMBOL.set(symbol.toUpperCase(), { symbol, z, nameDe, vdw, covalent });
});

export const DEFAULT_VDW = 2.0;
export const DEFAULT_COVALENT = 1.6;

/** Liefert die Elementdaten zu einem Symbol (Groß-/Kleinschreibung egal) oder undefined. */
export function element(symbol: string): ElementData | undefined {
  return BY_SYMBOL.get(symbol.trim().toUpperCase());
}

/** Normalisiert ein Elementsymbol ("CL" -> "Cl"); unbekannte Symbole -> undefined. */
export function normalizeSymbol(symbol: string): string | undefined {
  return element(symbol)?.symbol;
}

export function vdwRadius(symbol: string): number {
  return element(symbol)?.vdw ?? DEFAULT_VDW;
}

export function covalentRadius(symbol: string): number {
  return element(symbol)?.covalent ?? DEFAULT_COVALENT;
}

export const ELEMENT_COUNT = TABLE.length;
