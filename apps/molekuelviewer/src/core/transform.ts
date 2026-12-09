/**
 * Geometrische Transformationen der Molekülstruktur (nicht der Kamera).
 *
 * Eine Transformation wirkt auf die Atomkoordinaten im Koordinatensystem der Datei, mit dem
 * Schwerpunkt der Originalkoordinaten als festem Bezugspunkt. Die Originaldaten bleiben
 * unverändert; apply() erzeugt stets ein neues Koordinatenfeld. Spiegelungen sind echte
 * Spiegelungen der Koordinaten (Determinante −1) und kehren damit die Händigkeit um –
 * anders als eine spiegelverkehrte Bildschirmdarstellung.
 */
import { centroid, type Vec3 } from './geometry';

export type Axis = 'x' | 'y' | 'z';
export type Plane = 'xy' | 'xz' | 'yz';

export type TransformOp =
  | { readonly kind: 'rotate'; readonly axis: Axis; readonly degrees: number }
  | { readonly kind: 'mirror'; readonly plane: Plane };

/** 3×3-Matrix zeilenweise */
export type Mat3 = readonly [number, number, number, number, number, number, number, number, number];

export const IDENTITY: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];

export function multiply(a: Mat3, b: Mat3): Mat3 {
  const r = new Array<number>(9);
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      r[3 * i + j] = a[3 * i] * b[j] + a[3 * i + 1] * b[3 + j] + a[3 * i + 2] * b[6 + j];
    }
  }
  return r as unknown as Mat3;
}

export function determinant(m: Mat3): number {
  return m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6]);
}

/** Drehmatrix um eine Koordinatenachse (Rechte-Hand-Regel: positiver Winkel gegen den Uhrzeigersinn, Blick entgegen der Achse). */
export function rotationMatrix(axis: Axis, degrees: number): Mat3 {
  const r = (degrees * Math.PI) / 180;
  // Exakte Werte für Vielfache von 90° (vermeidet 6e-17-Reste)
  const snap = (v: number) => (Math.abs(v) < 1e-12 ? 0 : Math.abs(Math.abs(v) - 1) < 1e-12 ? Math.sign(v) : v);
  const c = snap(Math.cos(r)), s = snap(Math.sin(r));
  switch (axis) {
    case 'x': return [1, 0, 0, 0, c, -s, 0, s, c];
    case 'y': return [c, 0, s, 0, 1, 0, -s, 0, c];
    case 'z': return [c, -s, 0, s, c, 0, 0, 0, 1];
  }
}

/** Spiegelmatrix an einer Koordinatenebene durch den Bezugspunkt: XY-Ebene kehrt z um usw. */
export function mirrorMatrix(plane: Plane): Mat3 {
  switch (plane) {
    case 'xy': return [1, 0, 0, 0, 1, 0, 0, 0, -1];
    case 'xz': return [1, 0, 0, 0, -1, 0, 0, 0, 1];
    case 'yz': return [-1, 0, 0, 0, 1, 0, 0, 0, 1];
  }
}

export function opMatrix(op: TransformOp): Mat3 {
  return op.kind === 'rotate' ? rotationMatrix(op.axis, op.degrees) : mirrorMatrix(op.plane);
}

/** Wendet p' = M (p − c) + c auf alle Atome an; gibt ein neues Feld zurück. */
export function applyMatrix(positions: ArrayLike<number>, m: Mat3, pivot: Vec3): Float32Array {
  const out = new Float32Array(positions.length);
  const [cx, cy, cz] = pivot;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i] - cx, y = positions[i + 1] - cy, z = positions[i + 2] - cz;
    out[i] = m[0] * x + m[1] * y + m[2] * z + cx;
    out[i + 1] = m[3] * x + m[4] * y + m[5] * z + cy;
    out[i + 2] = m[6] * x + m[7] * y + m[8] * z + cz;
  }
  return out;
}

export function describeOp(op: TransformOp): string {
  if (op.kind === 'rotate') return `Drehung um die ${op.axis.toUpperCase()}-Achse um ${op.degrees.toLocaleString('de-DE')}°`;
  return `Spiegelung an der ${op.plane.toUpperCase()}-Ebene durch die Molekülmitte`;
}

/**
 * Folge von Strukturtransformationen mit Rückgängig-Funktion.
 * Die Gesamtmatrix wird stets aus den Originalkoordinaten neu berechnet; es sammeln sich
 * keine Rundungsfehler aus wiederholtem Anwenden auf bereits transformierte Koordinaten an.
 */
export class TransformStack {
  private readonly ops: TransformOp[] = [];
  private readonly listeners = new Set<() => void>();

  constructor(private readonly original: Readonly<Float32Array>, private readonly pivot: Vec3 = centroid(original)) {}

  get operations(): readonly TransformOp[] { return this.ops; }
  get canUndo(): boolean { return this.ops.length > 0; }

  /** Gesamtmatrix: zuletzt angewandte Operation steht links. */
  get matrix(): Mat3 {
    let m: Mat3 = IDENTITY;
    for (const op of this.ops) m = multiply(opMatrix(op), m);
    return m;
  }

  /** true, wenn die Struktur gegenüber dem Original gespiegelt ist (ungerade Zahl von Spiegelungen). */
  get mirrored(): boolean { return determinant(this.matrix) < 0; }

  push(op: TransformOp): void { this.ops.push(op); this.emit(); }
  undo(): TransformOp | undefined { const op = this.ops.pop(); if (op) this.emit(); return op; }
  reset(): void { if (this.ops.length) { this.ops.length = 0; this.emit(); } }

  /** Aktuelle Koordinaten (neues Feld). Ohne Operationen eine Kopie des Originals. */
  positions(): Float32Array {
    return this.ops.length ? applyMatrix(this.original, this.matrix, this.pivot) : new Float32Array(this.original);
  }

  onChange(fn: () => void): () => void { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  private emit(): void { for (const fn of this.listeners) fn(); }
}
