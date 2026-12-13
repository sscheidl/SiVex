/**
 * Stufenlose Modellüberblendung Stabmodell (t = 0) → Kugel-Stab-Modell (t = 1) → Kalottenmodell (t = 2).
 *
 * Verändert werden ausschließlich Darstellungsradien, nie die Atomkoordinaten.
 * - Atomkugeln: r = s(t) · r_vdW (Van-der-Waals-Radius aus core/elements). Bei t = 2 ist s = 1:
 *   Das Kalottenmodell zeigt die unskalierten Van-der-Waals-Radien.
 * - Bindungsstäbe: konstanter Radius je Stufe, zwischen den Stufen linear interpoliert.
 * Beim Stabmodell liegen die Kugeln vollständig innerhalb der Stabenden (s · r_vdW ≤ Stabradius
 * für alle Elemente der Tabelle), daher ist der Übergang ohne Sprung.
 */
export const STICK_RADIUS = 0.17;
export const BALL_STICK_BOND_RADIUS = 0.11;
export const BALL_SCALE = 0.28;
export const SPACEFILL_SCALE = 1.0;
/**
 * Kugeln im Stabmodell bleiben in den Stabenden verborgen: 0,045 · r_vdW ≤ 0,17 Å für alle
 * vdW-Radien bis 3,77 Å – das umfasst jedes Element der Tabelle (größter Wert: Fr 3,48 Å).
 * (0.1.0 verwendete 0,08 und deckte nur Radien bis 2,1 Å ab; Kalium ragte heraus – Review W3.)
 */
export const HIDDEN_SCALE = 0.045;

export const BLEND_STOPS = [
  { t: 0, label: 'Stabmodell' },
  { t: 1, label: 'Kugel-Stab-Modell' },
  { t: 2, label: 'Kalottenmodell' },
] as const;

const lerp = (a: number, b: number, x: number) => a + (b - a) * x;

export function clampBlend(t: number): number {
  return Number.isFinite(t) ? Math.min(2, Math.max(0, t)) : 1;
}

/** Skalierung der Atomkugeln (Faktor auf den vdW-Radius). */
export function sphereScale(t: number): number {
  const x = clampBlend(t);
  return x <= 1 ? lerp(HIDDEN_SCALE, BALL_SCALE, x) : lerp(BALL_SCALE, SPACEFILL_SCALE, x - 1);
}

/** Radius der Bindungsstäbe in Å. */
export function bondRadius(t: number): number {
  const x = clampBlend(t);
  return x <= 1 ? lerp(STICK_RADIUS, BALL_STICK_BOND_RADIUS, x) : BALL_STICK_BOND_RADIUS;
}

/** Name der Darstellungsform für Beschriftung und Bildschirmleser. */
export function blendLabel(t: number): string {
  const x = clampBlend(t);
  if (x < 0.15) return 'Stabmodell';
  if (x > 0.85 && x < 1.15) return 'Kugel-Stab-Modell';
  if (x > 1.85) return 'Kalottenmodell';
  return x < 1 ? 'Übergang Stab- zu Kugel-Stab-Modell' : 'Übergang Kugel-Stab- zu Kalottenmodell';
}
