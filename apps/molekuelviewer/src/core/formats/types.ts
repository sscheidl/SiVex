import type { RawBond } from '../perception';

/** Zwischenergebnis der Parser für kleine Moleküle (vor Kekulisierung und Aromatenerkennung). */
export interface SmallParse {
  name: string;
  elements: string[];
  charges: number[];
  names: string[];
  positions: number[];
  bonds: RawBond[];
  warnings: string[];
  /** false bei XYZ: Bindungen werden aus Abständen ermittelt */
  bondsFromFile: boolean;
}
