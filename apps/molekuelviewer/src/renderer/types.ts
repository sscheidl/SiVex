/**
 * Renderer-Schnittstelle. Oberfläche und Core sprechen nur mit dieser Schnittstelle;
 * NGL ist eine austauschbare Implementierung (renderer/ngl).
 */
import type { AromaticStyle, Molecule } from '../core';

/** Art einer Darstellungsebene. „model“ ist das stufenlos überblendbare Stab-/Kugel-Stab-/Kalottenmodell. */
export type LayerKind = 'model' | 'hyperball' | 'surface' | 'cartoon' | 'ribbon' | 'backbone' | 'bases' | 'ligands';

export type ColorScheme = 'element' | 'chain' | 'sstruc' | 'rainbow' | 'uniform';

/** Welche Atome eine Ebene zeigt (nur bei Makromolekülen relevant). */
export type LayerScope = 'all' | 'polymer' | 'ligands';

export type SurfaceType = 'ms' | 'sas' | 'vws';

export interface LayerSpec {
  readonly id: string;
  readonly kind: LayerKind;
  readonly visible: boolean;
  readonly color: ColorScheme;
  /** CSS-Farbe für color = 'uniform' */
  readonly uniformColor: string;
  /** Optionale Farben je Autor-Kettenkennung für color = 'chain'. */
  readonly chainColors?: Readonly<Record<string, string>>;
  /** 0 … 1 */
  readonly opacity: number;
  readonly scope: LayerScope;
  readonly surfaceType: SurfaceType;
}

export type Projection = 'perspective' | 'orthographic';
export type QualityProfile = 'standard' | 'presentation';
export type Theme = 'light' | 'dark';
export type StandardView = 'front' | 'back' | 'top' | 'bottom' | 'left' | 'right';

export interface RenderOptions {
  readonly showHydrogens: boolean;
  readonly aromaticStyle: AromaticStyle;
  readonly quality: QualityProfile;
  readonly theme: Theme;
  readonly backgroundColor?: string;
  readonly projection: Projection;
  /** 'AU' asymmetrische Einheit, 'BU1' erste biologische Einheit */
  readonly assembly: 'AU' | 'BU1';
  readonly showAxes: boolean;
}

/** Kamerazustand im Koordinatensystem der jeweiligen Szene. */
export interface CameraState {
  /** Drehung als Quaternion [x, y, z, w] */
  readonly rotation: readonly [number, number, number, number];
  /** Szenenmittelpunkt (Verschiebung) */
  readonly position: readonly [number, number, number];
  /** Kameraabstand (Zoom) */
  readonly distance: number;
}

export interface CameraCoupling { rotation: boolean; zoom: boolean; translation: boolean }

export interface AtomInfo {
  readonly index: number;
  readonly element: string;
  readonly atomName: string;
  /** Formalladung (z. B. −1 für C in CO) */
  readonly charge: number;
  readonly residue?: string;
  readonly residueNumber?: number;
  readonly chain?: string;
  readonly position: readonly [number, number, number];
}

export interface RendererStats {
  readonly atoms: number;
  readonly representations: number;
  readonly drawCalls: number;
  readonly pixelRatio: number;
  readonly webgl2: boolean;
}

export interface LoadedView {
  /** Originalkoordinaten in Rendering-Reihenfolge (Kopie) */
  readonly originalPositions: Float32Array;
  readonly atomCount: number;
}

export interface MoleculeRenderer {
  readonly container: HTMLElement;
  load(molecule: Molecule, layers: readonly LayerSpec[], blend: number, options: RenderOptions): Promise<LoadedView>;
  unload(): void;
  setLayers(layers: readonly LayerSpec[]): void;
  /** Stufenlose Modellüberblendung: 0 = Stabmodell, 1 = Kugel-Stab-Modell, 2 = Kalottenmodell */
  setModelBlend(t: number): void;
  setOptions(options: Partial<RenderOptions>): void;
  /** Neue Atomkoordinaten (Ergebnis einer Strukturtransformation); die Originale bleiben unberührt. */
  setPositions(positions: Float32Array): void;
  getCamera(): CameraState;
  /** Setzt Teile des Kamerazustands, ohne ein Änderungsereignis auszulösen (verhindert Rückkopplung). */
  applyCamera(state: CameraState, parts: CameraCoupling): void;
  /** Kamerazustand der Grundansicht (nach dem Zentrieren) */
  getHomeCamera(): CameraState;
  onCameraChange(fn: () => void): () => void;
  /** Zentrieren und einpassen, Blickrichtung bleibt */
  autoView(animate?: boolean): void;
  /** Von der Oberfläche verdeckte Ränder oben und unten (px): Das Molekül wird in den freien Bereich dazwischen eingepasst. */
  setInsets(insets: { top: number; bottom: number }): void;
  /** Grundansicht für die aktuelle Bildgröße neu bestimmen (Bezug der Kopplung); ein selbst gewählter Blick bleibt */
  rebaseHome(): void;
  /** Grundansicht: Startausrichtung (Hauptachsen), zentriert und eingepasst */
  resetView(): void;
  centerOnAtom(index: number): void;
  setStandardView(view: StandardView): void;
  setSpin(on: boolean): void;
  onAtomPicked(fn: (info: AtomInfo | null) => void): () => void;
  setHighlight(indices: readonly number[]): void;
  exportPng(options: { scale: number; transparent: boolean }): Promise<Blob>;
  resize(): void;
  stats(): RendererStats;
  onContextLost(fn: () => void): () => void;
  dispose(): void;
}

export type RendererFactory = (container: HTMLElement, options: RenderOptions) => MoleculeRenderer;
