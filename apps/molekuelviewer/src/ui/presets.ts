/**
 * Darstellungsvorlagen und deutsche Bezeichnungen. Welche Funktionen angeboten werden,
 * hängt vom geladenen Molekültyp ab (kleines Molekül, Protein, Nukleinsäure).
 */
import type { Molecule } from '../core';
import type { ColorScheme, LayerKind, LayerScope, LayerSpec, SurfaceType } from '../renderer/types';
import type { PreviewName } from './previews';

export type MoleculeClass = 'small' | 'protein' | 'nucleic' | 'mixed';

export function classify(m: Molecule): MoleculeClass {
  if (m.kind === 'small' || !m.macro || m.macro.polymer === 'none') return 'small';
  return m.macro.polymer;
}

export const KIND_LABEL: Record<LayerKind, string> = {
  model: 'Atommodell',
  hyperball: 'Hyperball',
  surface: 'Moleküloberfläche',
  cartoon: 'Bänder (Cartoon)',
  ribbon: 'Band (Ribbon)',
  backbone: 'Rückgrat',
  bases: 'Basen',
  ligands: 'Liganden',
};

export const KIND_HINT: Record<LayerKind, string> = {
  model: 'Stab-, Kugel-Stab- oder Kalottenmodell, stufenlos über den Regler',
  hyperball: 'Atome und Bindungen fließend verbunden',
  surface: 'Oberfläche, die ein Wassermolekül abtasten würde',
  cartoon: 'Helices als Spiralen, Faltblätter als Pfeile',
  ribbon: 'Verlauf der Kette als schmales Band',
  backbone: 'Nur die Hauptkette (Cα- bzw. Phosphatatome)',
  bases: 'Basen der Nukleotide als Stäbe',
  ligands: 'Nicht-Polymer-Gruppen wie Häm, Metallionen, Chromophor',
};

export const KIND_PREVIEW: Record<LayerKind, PreviewName> = {
  model: 'ballstick', hyperball: 'hyperball', surface: 'surface', cartoon: 'cartoon', ribbon: 'ribbon', backbone: 'backbone', bases: 'bases', ligands: 'ligands',
};

export const COLOR_LABEL: Record<ColorScheme, string> = {
  element: 'Element',
  chain: 'Kette',
  sstruc: 'Sekundärstruktur',
  rainbow: 'Regenbogen',
  uniform: 'Einfarbig',
};

export const COLOR_HINT: Record<ColorScheme, string> = {
  element: 'C grau, H weiß, O rot, N blau, S gelb, P orange',
  chain: 'Jede Polypeptid- bzw. Nukleinsäurekette in eigener Farbe',
  sstruc: 'α-Helix pink, β-Faltblatt gelb, Schleifen weiß',
  rainbow: 'Verlauf vom Anfang (blau) zum Ende (rot) der Kette',
  uniform: 'Eine Farbe für alles',
};

export const SCOPE_LABEL: Record<LayerScope, string> = { all: 'Alles', polymer: 'Kette', ligands: 'Liganden' };
export const SURFACE_LABEL: Record<SurfaceType, string> = { ms: 'Moleküloberfläche', sas: 'Lösungsmittel­zugänglich', vws: 'Van-der-Waals' };

export function kindsFor(cls: MoleculeClass): LayerKind[] {
  switch (cls) {
    case 'small': return ['model', 'hyperball', 'surface'];
    case 'protein': return ['cartoon', 'ribbon', 'backbone', 'model', 'surface', 'ligands', 'hyperball'];
    case 'nucleic': return ['cartoon', 'bases', 'backbone', 'model', 'surface', 'ligands'];
    case 'mixed': return ['cartoon', 'bases', 'backbone', 'model', 'surface', 'ligands'];
  }
}

export function colorsFor(cls: MoleculeClass, kind: LayerKind): ColorScheme[] {
  if (cls === 'small') return ['element', 'uniform'];
  if (kind === 'cartoon' || kind === 'ribbon' || kind === 'backbone') return cls === 'protein' ? ['sstruc', 'chain', 'rainbow', 'uniform'] : ['chain', 'rainbow', 'uniform'];
  return ['element', 'chain', 'uniform'];
}

let counter = 0;
export function layer(kind: LayerKind, patch: Partial<LayerSpec> = {}): LayerSpec {
  return {
    id: `L${++counter}`,
    kind,
    visible: true,
    color: 'element',
    uniformColor: '#4f8fe6',
    opacity: kind === 'surface' ? 0.55 : 1,
    scope: 'all',
    surfaceType: 'ms',
    ...patch,
  };
}

/** Schnellwahl im Dock (ersetzt die Ebenen). */
export interface QuickPreset {
  id: string;
  label: string;
  hint: string;
  preview: PreviewName;
  layers: () => LayerSpec[];
  /** Für das Atommodell: Überblendwert */
  blend?: number;
}

export function quickPresets(m: Molecule): QuickPreset[] {
  const cls = classify(m);
  const ligands = (m.macro?.hetGroups.length ?? 0) > 0;
  if (cls === 'small') return [];
  const polyColor: ColorScheme = cls === 'protein' ? 'sstruc' : 'chain';
  const withLig = (ls: LayerSpec[]) => (ligands ? [...ls, layer('ligands', { color: 'element' })] : ls);
  const presets: QuickPreset[] = [
    { id: 'cartoon', label: 'Bänder', hint: KIND_HINT.cartoon, preview: 'cartoon', layers: () => withLig(cls === 'protein' ? [layer('cartoon', { color: polyColor })] : [layer('cartoon', { color: 'chain' }), layer('bases', { color: 'element' })]) },
    { id: 'backbone', label: 'Rückgrat', hint: KIND_HINT.backbone, preview: 'backbone', layers: () => withLig([layer('backbone', { color: 'chain' })]) },
    { id: 'atoms', label: 'Atome', hint: 'Alle Atome als Kugel-Stab-Modell', preview: 'ballstick', layers: () => [layer('model', { color: 'element' })], blend: 1 },
    { id: 'spacefill', label: 'Kalotten', hint: 'Alle Atome mit Van-der-Waals-Radien', preview: 'spacefill', layers: () => [layer('model', { color: cls === 'protein' ? 'element' : 'element' })], blend: 2 },
    { id: 'surface', label: 'Oberfläche', hint: KIND_HINT.surface, preview: 'surface', layers: () => withLig([layer('cartoon', { color: polyColor }), layer('surface', { color: 'chain', opacity: 0.5, scope: 'polymer' })]) },
  ];
  return presets;
}

export function defaultLayers(m: Molecule): { layers: LayerSpec[]; blend: number; preset?: string } {
  const cls = classify(m);
  if (cls === 'small') return { layers: [layer('model')], blend: 1 };
  const p = quickPresets(m)[0];
  return { layers: p.layers(), blend: 1, preset: p.id };
}
