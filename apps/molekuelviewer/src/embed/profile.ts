import type { LayerSpec, RenderOptions } from '../renderer/types';

export type EmbedMode = 'cartoon' | 'model';

interface EmbedProfile {
  readonly id: string;
  readonly title: string;
  /** Dateiname in embed/public/molecules, ohne Verzeichnis oder URL. */
  readonly file: string;
  readonly pdbId?: string;
  readonly assembly: RenderOptions['assembly'];
  readonly initialMode: EmbedMode;
  readonly chainColors?: LayerSpec['chainColors'];
  readonly spin: boolean;
}

export const profile: EmbedProfile = {
  id: 'human-hemoglobin',
  title: 'Menschliches Hämoglobin (PDB: 1A3N)',
  file: '1a3n.cif',
  pdbId: '1A3N',
  assembly: 'AU',
  initialMode: 'cartoon',
  chainColors: { A: '#51841d', B: '#0075a8', C: '#7452a4', D: '#c24b26' },
  spin: true,
};

export function layersFor(mode: EmbedMode): LayerSpec[] {
  const common = { uniformColor: '#566879', opacity: 1, surfaceType: 'ms' } as const;
  const ribbons = mode === 'cartoon';
  return [
    { ...common, id: 'cartoon', kind: 'cartoon', scope: 'polymer', color: 'chain', chainColors: profile.chainColors, visible: ribbons },
    { ...common, id: 'ligands', kind: 'ligands', scope: 'ligands', color: 'element', visible: ribbons },
    // Das SiVex-Atommodell umfasst die ganze Struktur einschließlich Liganden, ohne Kristallwasser.
    { ...common, id: 'model', kind: 'model', scope: 'all', color: 'element', visible: !ribbons },
  ];
}
