/** Geometrische Hilfsfunktionen auf flachen Koordinatenfeldern (x0,y0,z0,x1,…). */

export type Vec3 = [number, number, number];

export function atomPos(p: ArrayLike<number>, i: number): Vec3 {
  return [p[3 * i], p[3 * i + 1], p[3 * i + 2]];
}

export function sub(a: Vec3, b: Vec3): Vec3 { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
export function dot(a: Vec3, b: Vec3): number { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
export function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
export function norm(a: Vec3): number { return Math.hypot(a[0], a[1], a[2]); }

export function distance(p: ArrayLike<number>, i: number, j: number): number {
  return norm(sub(atomPos(p, i), atomPos(p, j)));
}

/** Bindungswinkel i–j–k in Grad (j ist der Scheitel). */
export function angle(p: ArrayLike<number>, i: number, j: number, k: number): number {
  const a = sub(atomPos(p, i), atomPos(p, j));
  const b = sub(atomPos(p, k), atomPos(p, j));
  const c = dot(a, b) / (norm(a) * norm(b));
  return (Math.acos(Math.max(-1, Math.min(1, c))) * 180) / Math.PI;
}

/** Torsionswinkel i–j–k–l in Grad (−180 … 180). */
export function dihedral(p: ArrayLike<number>, i: number, j: number, k: number, l: number): number {
  const b0 = sub(atomPos(p, i), atomPos(p, j));
  const b1 = sub(atomPos(p, k), atomPos(p, j));
  const b2 = sub(atomPos(p, l), atomPos(p, k));
  const n1 = norm(b1);
  const b1n: Vec3 = [b1[0] / n1, b1[1] / n1, b1[2] / n1];
  const v = sub(b0, [b1n[0] * dot(b0, b1n), b1n[1] * dot(b0, b1n), b1n[2] * dot(b0, b1n)]);
  const w = sub(b2, [b1n[0] * dot(b2, b1n), b1n[1] * dot(b2, b1n), b1n[2] * dot(b2, b1n)]);
  const x = dot(v, w);
  const y = dot(cross(b1n, v), w);
  return (Math.atan2(y, x) * 180) / Math.PI;
}

export function centroid(p: ArrayLike<number>): Vec3 {
  const n = p.length / 3;
  if (n === 0) return [0, 0, 0];
  let x = 0, y = 0, z = 0;
  for (let i = 0; i < n; i++) { x += p[3 * i]; y += p[3 * i + 1]; z += p[3 * i + 2]; }
  return [x / n, y / n, z / n];
}

/**
 * Vorzeichenbehaftetes Volumen des Tetraeders (a−c)·((b−c)×(d−c)).
 * Das Vorzeichen kennzeichnet die Händigkeit einer Anordnung um ein Zentrum c;
 * eine echte Spiegelung kehrt es um, eine Drehung nicht.
 */
export function signedVolume(p: ArrayLike<number>, c: number, a: number, b: number, d: number): number {
  const pc = atomPos(p, c);
  return dot(sub(atomPos(p, a), pc), cross(sub(atomPos(p, b), pc), sub(atomPos(p, d), pc)));
}

/** Achsenparallele Begrenzung [min, max]. */
export function bounds(p: ArrayLike<number>): { min: Vec3; max: Vec3 } {
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < p.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      if (p[i + k] < min[k]) min[k] = p[i + k];
      if (p[i + k] > max[k]) max[k] = p[i + k];
    }
  }
  return { min, max };
}

/**
 * RMSD zweier gleich langer Koordinatensätze nach optimaler Überlagerung durch eine
 * eigentliche Drehung (keine Spiegelung) – Quaternionenverfahren nach Horn (1987).
 * Dient den Tests (z. B. Spiegelbild von L-Milchsäure deckt sich mit D-Milchsäure).
 */
export function rmsdAfterSuperposition(a: ArrayLike<number>, b: ArrayLike<number>, indices?: number[]): number {
  const idx = indices ?? Array.from({ length: a.length / 3 }, (_, i) => i);
  const sel = (p: ArrayLike<number>) => {
    const out = new Float64Array(idx.length * 3);
    idx.forEach((i, k) => { out[3 * k] = p[3 * i]; out[3 * k + 1] = p[3 * i + 1]; out[3 * k + 2] = p[3 * i + 2]; });
    return out;
  };
  const A = sel(a), B = sel(b);
  const ca = centroid(A), cb = centroid(B);
  const n = idx.length;
  let Sxx = 0, Sxy = 0, Sxz = 0, Syx = 0, Syy = 0, Syz = 0, Szx = 0, Szy = 0, Szz = 0, ga = 0, gb = 0;
  for (let i = 0; i < n; i++) {
    const ax = A[3 * i] - ca[0], ay = A[3 * i + 1] - ca[1], az = A[3 * i + 2] - ca[2];
    const bx = B[3 * i] - cb[0], by = B[3 * i + 1] - cb[1], bz = B[3 * i + 2] - cb[2];
    Sxx += ax * bx; Sxy += ax * by; Sxz += ax * bz;
    Syx += ay * bx; Syy += ay * by; Syz += ay * bz;
    Szx += az * bx; Szy += az * by; Szz += az * bz;
    ga += ax * ax + ay * ay + az * az;
    gb += bx * bx + by * by + bz * bz;
  }
  const N = [
    [Sxx + Syy + Szz, Syz - Szy, Szx - Sxz, Sxy - Syx],
    [Syz - Szy, Sxx - Syy - Szz, Sxy + Syx, Szx + Sxz],
    [Szx - Sxz, Sxy + Syx, -Sxx + Syy - Szz, Syz + Szy],
    [Sxy - Syx, Szx + Sxz, Syz + Szy, -Sxx - Syy + Szz],
  ];
  const lambda = largestEigenvalueSymmetric4(N);
  const msd = Math.max(0, (ga + gb - 2 * lambda) / n);
  return Math.sqrt(msd);
}

/** Größter Eigenwert einer symmetrischen 4×4-Matrix (Jacobi-Verfahren). */
function largestEigenvalueSymmetric4(m: number[][]): number {
  const a = m.map((r) => r.slice());
  for (let sweep = 0; sweep < 60; sweep++) {
    let off = 0;
    for (let p = 0; p < 4; p++) for (let q = p + 1; q < 4; q++) off += a[p][q] * a[p][q];
    if (off < 1e-18) break;
    for (let p = 0; p < 4; p++) {
      for (let q = p + 1; q < 4; q++) {
        if (Math.abs(a[p][q]) < 1e-15) continue;
        const theta = (a[q][q] - a[p][p]) / (2 * a[p][q]);
        const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(t * t + 1), s = t * c;
        for (let k = 0; k < 4; k++) {
          const akp = a[k][p], akq = a[k][q];
          a[k][p] = c * akp - s * akq;
          a[k][q] = s * akp + c * akq;
        }
        for (let k = 0; k < 4; k++) {
          const apk = a[p][k], aqk = a[q][k];
          a[p][k] = c * apk - s * aqk;
          a[q][k] = s * apk + c * aqk;
        }
      }
    }
  }
  return Math.max(a[0][0], a[1][1], a[2][2], a[3][3]);
}

/**
 * Hauptachsen der Atomverteilung (Eigenvektoren der Kovarianzmatrix, nach fallender Ausdehnung).
 * Liefert ein rechtshändiges Orthonormalsystem [a1, a2, a3]; dient nur der Ausrichtung der Kamera.
 */
export function principalAxes(p: ArrayLike<number>): [Vec3, Vec3, Vec3] {
  const n = p.length / 3;
  const c = centroid(p);
  const m = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let i = 0; i < n; i++) {
    const d = [p[3 * i] - c[0], p[3 * i + 1] - c[1], p[3 * i + 2] - c[2]];
    for (let r = 0; r < 3; r++) for (let s = 0; s < 3; s++) m[r][s] += d[r] * d[s];
  }
  // Jacobi-Verfahren für symmetrische 3×3-Matrizen
  const a = m.map((r) => r.slice());
  const v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let sweep = 0; sweep < 50; sweep++) {
    let off = 0;
    for (let r = 0; r < 3; r++) for (let s = r + 1; s < 3; s++) off += a[r][s] * a[r][s];
    if (off < 1e-20) break;
    for (let r = 0; r < 3; r++) for (let s = r + 1; s < 3; s++) {
      if (Math.abs(a[r][s]) < 1e-15) continue;
      const theta = (a[s][s] - a[r][r]) / (2 * a[r][s]);
      const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
      const cs = 1 / Math.sqrt(t * t + 1), sn = t * cs;
      for (let k = 0; k < 3; k++) { const x = a[k][r], y = a[k][s]; a[k][r] = cs * x - sn * y; a[k][s] = sn * x + cs * y; }
      for (let k = 0; k < 3; k++) { const x = a[r][k], y = a[s][k]; a[r][k] = cs * x - sn * y; a[s][k] = sn * x + cs * y; }
      for (let k = 0; k < 3; k++) { const x = v[k][r], y = v[k][s]; v[k][r] = cs * x - sn * y; v[k][s] = sn * x + cs * y; }
    }
  }
  const order = [0, 1, 2].sort((x, y) => a[y][y] - a[x][x]);
  const col = (k: number): Vec3 => {
    const e: Vec3 = [v[0][k], v[1][k], v[2][k]];
    // Vorzeichen festlegen (größte Komponente positiv), damit die Ausrichtung reproduzierbar ist
    const big = e.reduce((b, x, i) => (Math.abs(x) > Math.abs(e[b]) ? i : b), 0);
    return e[big] < 0 ? [-e[0], -e[1], -e[2]] : e;
  };
  const a1 = col(order[0]), a2 = col(order[1]);
  return [a1, a2, cross(a1, a2)];
}

/** Quaternion [x, y, z, w] einer Drehmatrix mit den Zeilen r0, r1, r2. */
export function quaternionFromRows(r0: Vec3, r1: Vec3, r2: Vec3): [number, number, number, number] {
  const m00 = r0[0], m01 = r0[1], m02 = r0[2], m10 = r1[0], m11 = r1[1], m12 = r1[2], m20 = r2[0], m21 = r2[1], m22 = r2[2];
  const tr = m00 + m11 + m22;
  let x: number, y: number, z: number, w: number;
  if (tr > 0) { const s = 0.5 / Math.sqrt(tr + 1); w = 0.25 / s; x = (m21 - m12) * s; y = (m02 - m20) * s; z = (m10 - m01) * s; }
  else if (m00 > m11 && m00 > m22) { const s = 2 * Math.sqrt(1 + m00 - m11 - m22); w = (m21 - m12) / s; x = 0.25 * s; y = (m01 + m10) / s; z = (m02 + m20) / s; }
  else if (m11 > m22) { const s = 2 * Math.sqrt(1 + m11 - m00 - m22); w = (m02 - m20) / s; x = (m01 + m10) / s; y = 0.25 * s; z = (m12 + m21) / s; }
  else { const s = 2 * Math.sqrt(1 + m22 - m00 - m11); w = (m10 - m01) / s; x = (m02 + m20) / s; y = (m12 + m21) / s; z = 0.25 * s; }
  return [x, y, z, w];
}
