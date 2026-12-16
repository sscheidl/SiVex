/**
 * NGL-Adapter: setzt die Renderer-Schnittstelle mit NGL 2.5.0 um.
 * NGL wird nicht verändert; der Adapter nutzt nur dessen öffentliche Objekte (Stage, Komponenten,
 * Darstellungen, Shape) und an wenigen dokumentierten Stellen die Viewer-Interna
 * (rotationGroup, translationGroup, cameraDistance, renderer) für Kamerakopplung und Pixeldichte.
 */
import * as NGL from 'ngl';
import { ImportError, vdwRadius, writeMolfile, centroid, principalAxes, quaternionFromRows, type Molecule } from '../../core';
import { bondRadius, clampBlend, sphereScale } from '../blend';
import type {
  AtomInfo, CameraCoupling, CameraState, LayerSpec, LoadedView, MoleculeRenderer, RenderOptions, RendererStats, StandardView,
} from '../types';

/* eslint-disable @typescript-eslint/no-explicit-any */
type AnyRepr = any;

const BACKGROUND = { light: '#e8edf3', dark: '#10161e' } as const;
const HIGHLIGHT_COLOR = '#ffb000';
const RING_COLOR = { light: '#3a4554', dark: '#c9d3de' } as const;

/**
 * Chromophore, die aus Aminosäuren der Kette entstanden sind (GFP und Verwandte). NGL zählt sie zum Polymer,
 * im Band sind sie nicht zu erkennen; die Ebene „Liganden“ zeigt sie deshalb zusätzlich.
 */
const CHAIN_CHROMOPHORES = ['CRO', 'CR2', 'CRF', 'CRQ', 'CRU', 'CH6', 'GYS', 'NRQ', 'SWG'];

/** Mindestabstand des Moleküls zu Kopfleiste und Dock in der Grundansicht (px) */
const FIT_MARGIN = 8;

interface LayerReprs { spec: LayerSpec; reprs: AnyRepr[] }

export class NglRenderer implements MoleculeRenderer {
  readonly container: HTMLElement;
  private stage: any;
  private component: any = null;
  private molecule: Molecule | null = null;
  private layers = new Map<string, LayerReprs>();
  private chainSchemes = new Map<NonNullable<LayerSpec['chainColors']>, string>();
  private layerOrder: LayerSpec[] = [];
  private blend = 1;
  private options: RenderOptions;
  private radiusData: Record<number, number> = {};
  private original: Float32Array = new Float32Array(0);
  private current: Float32Array = new Float32Array(0);
  private home: CameraState | null = null;
  /** Startausrichtung: längste Ausdehnung waagerecht, zweitlängste senkrecht (nur Kamera, keine Datenänderung) */
  private homeRotation: [number, number, number, number] = [0, 0, 0, 1];
  private ringShape: any = null;
  private axesShape: any = null;
  private highlightRepr: AnyRepr = null;
  private highlightShape: any = null;
  private highlighted: number[] = [];
  private cameraListeners = new Set<() => void>();
  /** Unterdrückt Kamerasignale bei internen Neuberechnungen (keine Weitergabe an die gekoppelte Ansicht) */
  private quiet = false;
  /** Von Kopfleiste und Dock verdeckte Ränder (px); das Molekül sitzt mittig im freien Bereich dazwischen */
  private insets = { top: 0, bottom: 0 };
  private exporting = false;
  private pickListeners = new Set<(i: AtomInfo | null) => void>();
  private lostListeners = new Set<() => void>();
  private disposed = false;
  private canvas: HTMLCanvasElement | null = null;
  private readonly onLost = (e: Event) => { e.preventDefault(); this.lostListeners.forEach((f) => f()); };
  private loadToken = 0;
  /** Antippen auf Touch-Geräten: NGL 2.5.0 meldet dort keinen Klick (touchend ohne clicked-Signal). */
  private tap: { id: number; x: number; y: number; t: number } | null = null;
  private readonly activeTouches = new Set<number>();
  private readonly onPointerDown = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') return;
    // Erster Finger einer neuen Berührung: verwaiste Zeiger (z. B. ohne pointerup) verwerfen
    if (e.isPrimary) this.activeTouches.clear();
    this.activeTouches.add(e.pointerId);
    this.tap = this.activeTouches.size === 1 ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() } : null;
  };
  private readonly onPointerUp = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') return;
    this.activeTouches.delete(e.pointerId);
    const t = this.tap;
    this.tap = null;
    if (!t || t.id !== e.pointerId || e.type === 'pointercancel') return;
    if (Math.hypot(e.clientX - t.x, e.clientY - t.y) > 10 || performance.now() - t.t > 500) return;
    const rect = this.container.getBoundingClientRect();
    const cx = e.clientX - rect.left, cy = rect.height - (e.clientY - rect.top);
    this.handlePick(this.stage?.pickingControls.pick(cx, cy), [cx, cy]);
  };

  constructor(container: HTMLElement, options: RenderOptions) {
    this.container = container;
    this.options = options;
    this.stage = new NGL.Stage(container, {
      backgroundColor: options.backgroundColor ?? BACKGROUND[options.theme],
      cameraType: options.projection,
      quality: options.quality === 'presentation' ? 'high' : 'medium',
      sampleLevel: 0,
      tooltip: false,
      fogNear: 100,
      fogFar: 100,
      clipNear: 0,
      lightIntensity: 1.15,
      ambientIntensity: 0.35,
      rotateSpeed: 2.0,
      zoomSpeed: 1.2,
      hoverTimeout: -1,
    });
    if (!this.stage.viewer.renderer) {
      container.replaceChildren();
      throw new Error('WebGL konnte nicht initialisiert werden.');
    }
    // Nur Kamerabedienung: Strukturen dürfen sich nicht per Maus verschieben oder drehen lassen,
    // Strukturtransformationen laufen ausschließlich über den Core.
    const mc = this.stage.mouseControls;
    for (const t of ['drag-ctrl-shift-right', 'drag-ctrl-shift-left', 'clickPick-right', 'clickPick-ctrl-left', 'clickPick-middle', 'clickPick-left', 'hoverPick', 'scroll-ctrl', 'scroll-shift', 'scroll-shift-ctrl']) mc.remove(t);
    this.stage.keyControls.clear();
    this.stage.signals.clicked.add((proxy: any) => {
      const cp = this.stage.mouseObserver.canvasPosition;
      this.handlePick(proxy, [cp.x, cp.y]);
    });
    this.stage.viewerControls.signals.changed.add(() => { this.updateShift(); if (!this.quiet) this.cameraListeners.forEach((f) => f()); });
    this.canvas = container.querySelector('canvas');
    this.canvas?.addEventListener('webglcontextlost', this.onLost, false);
    container.addEventListener('pointerdown', this.onPointerDown);
    container.addEventListener('pointerup', this.onPointerUp);
    container.addEventListener('pointercancel', this.onPointerUp);
    this.applyPixelRatio();
  }

  // ---------------------------------------------------------------- Laden

  /**
   * Lädt ein Molekül transaktional: Die bisherige Struktur bleibt sichtbar, bis die neue von NGL
   * eingelesen und geprüft ist. Schlägt etwas fehl, bleibt die Ansicht unverändert.
   */
  async load(molecule: Molecule, layers: readonly LayerSpec[], blend: number, options: RenderOptions): Promise<LoadedView> {
    const token = ++this.loadToken;
    const stage = this.stage;
    // Eingabe für NGL vorbereiten, bevor irgendetwas an der Ansicht geändert wird
    const blob = molecule.kind === 'small'
      ? new Blob([writeMolfile(molecule, molecule.positions, options.aromaticStyle)], { type: 'text/plain' })
      : new Blob([molecule.sourceText], { type: 'text/plain' });
    const params = molecule.kind === 'small'
      ? { ext: 'sdf', name: molecule.name, defaultRepresentation: false }
      : { ext: molecule.format === 'pdb' ? 'pdb' : 'cif', name: molecule.name, defaultRepresentation: false, firstModelOnly: true };
    const comp: any = await stage.loadFile(blob, params);
    const discard = () => { try { stage.removeComponent(comp); } catch { /* Stage bereits freigegeben */ } };
    if (this.disposed || token !== this.loadToken) { discard(); throw new Error('abgebrochen'); }
    const s = comp?.structure;
    const n: number = s?.atomStore?.count ?? 0;
    const original = new Float32Array(n * 3);
    const ap = n ? s.getAtomProxy() : null;
    for (let i = 0; i < n; i++) {
      ap.index = i;
      original[3 * i] = ap.x; original[3 * i + 1] = ap.y; original[3 * i + 2] = ap.z;
    }
    // Prüfung am tatsächlich eingelesenen Datensatz (nicht nur am Core-Parser)
    const problem = !n ? 'Die Rendering-Engine hat keine Atome eingelesen.'
      : molecule.kind === 'small' && n !== molecule.atoms.length ? `Die Rendering-Engine hat ${n} statt ${molecule.atoms.length} Atome eingelesen.`
        : original.some((v) => !Number.isFinite(v)) ? 'Die Datei enthält Atome ohne gültige Koordinaten.' : '';
    if (problem) { discard(); throw new ImportError('invalid-coordinates', problem); }
    // Übernahme: erst jetzt die alte Struktur entfernen
    this.unload();
    this.setSpin(false);
    this.molecule = molecule;
    this.options = options;
    this.blend = clampBlend(blend);
    this.component = comp;
    this.original = original;
    this.current = new Float32Array(original);
    // Van-der-Waals-Radien je Atom aus der Elementtabelle des Cores
    this.radiusData = {};
    for (let i = 0; i < n; i++) { ap.index = i; this.radiusData[i] = vdwRadius(ap.element); }
    this.setLayers(layers);
    this.updateRings();
    this.updateAxes();
    const [a1, a2, a3] = principalAxes(this.original);
    this.homeRotation = quaternionFromRows(a1, a2, a3);
    // Aktuelle Containergröße übernehmen (z. B. direkt nach dem Öffnen der geteilten Ansicht)
    this.resetView();
    return { originalPositions: new Float32Array(this.original), atomCount: n };
  }

  unload(): void {
    this.layers.clear();
    this.layerOrder = [];
    this.highlightRepr = null;
    this.highlighted = [];
    for (const shape of [this.ringShape, this.axesShape, this.highlightShape]) if (shape) this.stage.removeComponent(shape);
    this.ringShape = this.axesShape = this.highlightShape = null;
    if (this.component) { this.stage.removeComponent(this.component); this.component = null; }
    this.molecule = null;
    this.home = null;
  }

  // ---------------------------------------------------------------- Ebenen

  private selectionFor(spec: LayerSpec): string {
    const parts: string[] = [];
    if (this.molecule?.kind === 'macro') {
      if (spec.scope === 'polymer') parts.push('polymer');
      else if (spec.scope === 'ligands') parts.push(this.ligandSelection());
      else if (spec.kind === 'model' || spec.kind === 'hyperball') parts.push('not water');
      if (this.options.assembly === 'AU') { /* Auswahl gilt für die asymmetrische Einheit */ }
    }
    if (!this.options.showHydrogens) parts.push('not hydrogen');
    return parts.length ? parts.join(' and ') : '*';
  }

  private ligandSelection(): string {
    const het = this.molecule?.macro?.hetGroups ?? [];
    return `(${['ligand', 'ion', ...CHAIN_CHROMOPHORES.filter((r) => het.includes(r)).map((r) => `[${r}]`)].join(' or ')})`;
  }

  private layerColor(layer: LayerSpec): Record<string, unknown> {
    switch (layer.color) {
      case 'element': return { colorScheme: 'element' };
      case 'chain': {
        if (!layer.chainColors) return { colorScheme: 'chainname' };
        let scheme = this.chainSchemes.get(layer.chainColors);
        if (!scheme) {
          const colors: Parameters<typeof NGL.ColormakerRegistry.addSelectionScheme>[0] =
            Object.entries(layer.chainColors).map(([chain, color]) => [color, `:${chain}`, undefined]);
          colors.push(['#566879', '*', undefined]);
          scheme = NGL.ColormakerRegistry.addSelectionScheme(colors);
          this.chainSchemes.set(layer.chainColors, scheme);
        }
        return { colorScheme: scheme };
      }
      case 'sstruc': return { colorScheme: 'sstruc' };
      case 'rainbow': return { colorScheme: 'residueindex' };
      case 'uniform': return { colorScheme: 'uniform', colorValue: layer.uniformColor };
    }
  }

  private buildLayer(spec: LayerSpec): AnyRepr[] {
    const c = this.component;
    const base = {
      sele: this.selectionFor(spec),
      opacity: spec.opacity,
      visible: spec.visible,
      ...(this.molecule?.kind === 'macro' ? { assembly: this.options.assembly } : {}),
      roughness: 0.45,
      metalness: 0.0,
      depthWrite: spec.opacity >= 0.99,
      side: 'front',
      ...this.layerColor(spec),
    };
    switch (spec.kind) {
      case 'model': {
        const s = sphereScale(this.blend);
        return [
          c.addRepresentation('licorice', { ...base, radiusType: 'size', radiusSize: bondRadius(this.blend), multipleBond: 'symmetric', bondSpacing: 1.0, bondScale: 0.45 }),
          c.addRepresentation('spacefill', { ...base, radiusType: 'data', radiusData: this.radiusData, radiusScale: s, visible: spec.visible }),
        ];
      }
      case 'hyperball': return [c.addRepresentation('hyperball', { ...base, shrink: 0.12, radiusType: 'data', radiusData: this.radiusData, radiusScale: 0.25 })];
      case 'surface': return [c.addRepresentation('surface', { ...base, surfaceType: spec.surfaceType, probeRadius: 1.4, smooth: 2, useWorker: true, side: 'front', opaqueBack: false })];
      case 'cartoon': return [c.addRepresentation('cartoon', { ...base, sele: 'polymer', aspectRatio: 5, quality: 'auto' })];
      case 'ribbon': return [c.addRepresentation('ribbon', { ...base, sele: 'polymer' })];
      case 'backbone': return [c.addRepresentation('backbone', { ...base, sele: 'polymer', radiusType: 'size', radiusSize: 0.35 })];
      case 'bases': return [c.addRepresentation('base', { ...base, sele: 'nucleic' })];
      case 'ligands': return [c.addRepresentation('ball+stick', { ...base, sele: this.ligandSelection() + (this.options.showHydrogens ? '' : ' and not hydrogen'), aspectRatio: 2.0, multipleBond: 'symmetric' })];
    }
  }

  setLayers(layers: readonly LayerSpec[]): void {
    if (!this.component) { this.layerOrder = [...layers]; return; }
    const next = new Map(layers.map((l) => [l.id, l]));
    for (const [id, entry] of this.layers) {
      if (!next.has(id)) { entry.reprs.forEach((r) => this.component.removeRepresentation(r)); this.layers.delete(id); }
    }
    for (const spec of layers) {
      const entry = this.layers.get(spec.id);
      if (!entry) { this.layers.set(spec.id, { spec, reprs: this.buildLayer(spec) }); continue; }
      const old = entry.spec;
      if (old === spec) continue;
      const structural = old.kind !== spec.kind || old.scope !== spec.scope || old.surfaceType !== spec.surfaceType;
      if (structural) {
        entry.reprs.forEach((r) => this.component.removeRepresentation(r));
        entry.reprs = this.buildLayer(spec);
      } else {
        // Nur Darstellungsparameter ändern – kein Neuaufbau der Geometrie
        const colorChanged = old.color !== spec.color || old.uniformColor !== spec.uniformColor || old.chainColors !== spec.chainColors;
        const params: Record<string, unknown> = {};
        if (colorChanged) Object.assign(params, this.layerColor(spec));
        if (old.opacity !== spec.opacity) Object.assign(params, { opacity: spec.opacity, depthWrite: spec.opacity >= 0.99 });
        for (const r of entry.reprs) {
          if (Object.keys(params).length) r.setParameters(params);
          if (old.visible !== spec.visible) r.setVisibility(spec.visible);
        }
      }
      entry.spec = spec;
    }
    const ringKey = this.ringKey();
    this.layerOrder = [...layers];
    if (ringKey !== this.ringKey()) this.updateRings();
    else this.applyRingStyle();
  }

  /** Was den Aufbau des Aromatenkreises bestimmt (Deckkraft und Sichtbarkeit ändern nur den Stil). */
  private ringKey(): string {
    const model = this.layerOrder.find((l) => l.kind === 'model');
    return model ? model.id : '';
  }

  /** Kreis übernimmt Sichtbarkeit und Deckkraft der zugehörigen Atommodell-Ebene (Review W3). */
  private applyRingStyle(): void {
    if (!this.ringShape) return;
    const model = this.layerOrder.find((l) => l.kind === 'model');
    const visible = !!model?.visible && this.blend < 1.6; // im Kalottenmodell liegt der Kreis in den Kugeln
    this.ringShape.setVisibility(visible);
    this.ringShape.eachRepresentation((r: any) => r.setParameters({ opacity: model?.opacity ?? 1, depthWrite: (model?.opacity ?? 1) >= 0.99 }));
  }

  setModelBlend(t: number): void {
    this.blend = clampBlend(t);
    const s = sphereScale(this.blend);
    const br = bondRadius(this.blend);
    for (const { spec, reprs } of this.layers.values()) {
      if (spec.kind !== 'model') continue;
      // Nur Radien: NGL aktualisiert dafür einen Puffer, ohne die Geometrie neu zu erzeugen.
      // Unveränderte Werte nicht erneut setzen (bei t > 1 bleibt der Stabradius konstant).
      if (Math.abs(reprs[0].getParameters().radiusSize - br) > 1e-6) reprs[0].setParameters({ radiusSize: br });
      if (Math.abs(reprs[1].getParameters().radiusScale - s) > 1e-6) reprs[1].setParameters({ radiusScale: s });
    }
    // Auswahlkugeln nur skalieren, nicht neu aufbauen (Review: Leistung beim Regler)
    this.highlightRepr?.setParameters({ radiusScale: this.highlightScale() });
    this.applyRingStyle();
  }

  private highlightScale(): number { return Math.max(sphereScale(this.blend), 0.2) + 0.12; }

  setOptions(options: Partial<RenderOptions>): void {
    const prev = this.options;
    this.options = { ...prev, ...options };
    const o = this.options;
    if (o.theme !== prev.theme || o.backgroundColor !== prev.backgroundColor) {
      this.stage.setParameters({ backgroundColor: o.backgroundColor ?? BACKGROUND[o.theme] });
    }
    if (o.theme !== prev.theme) { this.updateRings(); this.updateAxes(); }
    if (o.projection !== prev.projection) { this.stage.setParameters({ cameraType: o.projection }); this.updateShift(); }
    if (o.quality !== prev.quality) { this.stage.setParameters({ quality: o.quality === 'presentation' ? 'high' : 'medium' }); this.applyPixelRatio(); }
    if (o.showAxes !== prev.showAxes) this.updateAxes();
    const rebuildLayers = o.showHydrogens !== prev.showHydrogens || o.assembly !== prev.assembly;
    if (rebuildLayers && this.component) {
      const specs = this.layerOrder;
      for (const e of this.layers.values()) e.reprs.forEach((r) => this.component.removeRepresentation(r));
      this.layers.clear();
      this.setLayers(specs);
      if (this.highlighted.length) this.setHighlight(this.highlighted);
    }
    if (o.aromaticStyle !== prev.aromaticStyle && this.molecule?.kind === 'small') void this.reloadSmall();
  }

  /** Lädt ein kleines Molekül mit anderer Bindungsdarstellung neu (Kamera und Transformation bleiben). */
  private async reloadSmall(): Promise<void> {
    const m = this.molecule;
    if (!m) return;
    const cam = this.getCamera();
    const home = this.home;
    const homeRotation = this.homeRotation;
    const positions = new Float32Array(this.current);
    const original = this.original;
    const highlighted = this.highlighted;
    const spinning = this.spinning;
    try { await this.load(m, this.layerOrder, this.blend, this.options); } catch { return; }
    this.original = original;
    if (positions.some((v, i) => v !== original[i])) this.setPositions(positions);
    this.home = home;
    this.homeRotation = homeRotation;
    this.applyCamera(cam, { rotation: true, zoom: true, translation: true });
    if (highlighted.length) this.setHighlight(highlighted);
    if (spinning) this.setSpin(true);
  }

  setPositions(positions: Float32Array): void {
    if (!this.component) return;
    if (positions.length !== this.original.length) throw new Error('Koordinatenfeld passt nicht zur Struktur');
    this.current = new Float32Array(positions);
    // Kopie übergeben: NGL übernimmt die Werte in seinen eigenen Atomspeicher
    this.component.structure.updatePosition(new Float32Array(positions), true);
    this.updateRings();
    if (this.highlighted.length) this.setHighlight(this.highlighted);
    this.stage.viewer.requestRender();
  }

  // ---------------------------------------------------------------- Formen (Aromatenringe, Achsen, Auswahl)

  private updateRings(): void {
    if (this.ringShape) { this.stage.removeComponent(this.ringShape); this.ringShape = null; }
    const m = this.molecule;
    if (!m || m.kind !== 'small' || this.options.aromaticStyle !== 'ring' || !m.aromaticRings.length) return;
    const model = this.layerOrder.find((l) => l.kind === 'model');
    if (!model) return;
    const shape = new NGL.Shape('aromaten', { disableImpostor: false });
    const color = new NGL.Color(RING_COLOR[this.options.theme]);
    const p = this.current;
    for (const ring of m.aromaticRings) {
      const pts = ring.map((i) => [p[3 * i], p[3 * i + 1], p[3 * i + 2]]);
      const c = [0, 1, 2].map((k) => pts.reduce((s, q) => s + q[k], 0) / pts.length);
      const rr = pts.reduce((s, q) => s + Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2]), 0) / pts.length;
      // Ebene des Rings über das Kreuzprodukt zweier Radiusvektoren
      const u = pts[0].map((v, k) => v - c[k]);
      const w = pts[1].map((v, k) => v - c[k]);
      let nrm = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const nl = Math.hypot(nrm[0], nrm[1], nrm[2]) || 1; nrm = nrm.map((v) => v / nl);
      const ul = Math.hypot(u[0], u[1], u[2]) || 1;
      const e1 = u.map((v) => v / ul);
      const e2 = [nrm[1] * e1[2] - nrm[2] * e1[1], nrm[2] * e1[0] - nrm[0] * e1[2], nrm[0] * e1[1] - nrm[1] * e1[0]];
      const r = rr * 0.62;
      const seg = 30;
      for (let k = 0; k < seg; k += 2) { // gestrichelter Kreis
        const a0 = (k / seg) * 2 * Math.PI, a1 = ((k + 1) / seg) * 2 * Math.PI;
        const q0 = [0, 1, 2].map((d) => c[d] + r * (Math.cos(a0) * e1[d] + Math.sin(a0) * e2[d]));
        const q1 = [0, 1, 2].map((d) => c[d] + r * (Math.cos(a1) * e1[d] + Math.sin(a1) * e2[d]));
        shape.addCylinder(q0, q1, color, 0.045, 'Delokalisierte Elektronen');
      }
    }
    this.ringShape = this.stage.addComponentFromObject(shape);
    this.ringShape.addRepresentation('buffer', { opacity: model.opacity });
    this.applyRingStyle();
  }

  private updateAxes(): void {
    if (this.axesShape) { this.stage.removeComponent(this.axesShape); this.axesShape = null; }
    if (!this.options.showAxes || !this.component) return;
    const c = centroid(this.original);
    const box = this.component.structure.boundingBox;
    const len = Math.max(2.5, 0.6 * Math.max(box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z));
    const shape = new NGL.Shape('achsen');
    const axes: Array<[string, number[], string]> = [['X', [1, 0, 0], '#e0443e'], ['Y', [0, 1, 0], '#2fa84f'], ['Z', [0, 0, 1], '#3b7de0']];
    for (const [label, d, col] of axes) {
      const end = c.map((v, k) => v + d[k] * len);
      const tip = c.map((v, k) => v + d[k] * (len + 0.6));
      shape.addArrow(c, end, new NGL.Color(col).toArray(), 0.06, `${label}-Achse`);
      shape.addCone(end, tip, new NGL.Color(col).toArray(), 0.2, `${label}-Achse`);
      shape.addText(c.map((v, k) => v + d[k] * (len + 1.1)), new NGL.Color(col).toArray(), 1.4, label);
    }
    this.axesShape = this.stage.addComponentFromObject(shape);
    this.axesShape.addRepresentation('buffer');
  }

  setHighlight(indices: readonly number[]): void {
    this.highlighted = [...indices];
    if (!this.component) return;
    if (this.highlightRepr) { this.component.removeRepresentation(this.highlightRepr); this.highlightRepr = null; }
    if (this.highlightShape) { this.stage.removeComponent(this.highlightShape); this.highlightShape = null; }
    if (!indices.length) { this.stage.viewer.requestRender(); return; }
    const scale = this.highlightScale();
    this.highlightRepr = this.component.addRepresentation('spacefill', {
      sele: '@' + indices.join(','), color: HIGHLIGHT_COLOR, opacity: 0.45, depthWrite: false,
      radiusType: 'data', radiusData: this.radiusData, radiusScale: scale,
      ...(this.molecule?.kind === 'macro' ? { assembly: this.options.assembly } : {}),
    });
    if (indices.length >= 2) {
      const shape = new NGL.Shape('messung');
      const col = new NGL.Color(HIGHLIGHT_COLOR).toArray();
      const p = this.current;
      for (let k = 0; k + 1 < indices.length; k++) {
        const a = indices[k], b = indices[k + 1];
        const pa = [p[3 * a], p[3 * a + 1], p[3 * a + 2]], pb = [p[3 * b], p[3 * b + 1], p[3 * b + 2]];
        const n = 10;
        for (let s = 0; s < n; s += 2) {
          const q0 = pa.map((v, d) => v + (pb[d] - v) * (s / n));
          const q1 = pa.map((v, d) => v + (pb[d] - v) * ((s + 1) / n));
          shape.addCylinder(q0, q1, col, 0.04, 'Messlinie');
        }
      }
      this.highlightShape = this.stage.addComponentFromObject(shape);
      this.highlightShape.addRepresentation('buffer');
    }
  }

  // ---------------------------------------------------------------- Auswahl

  /** Wertet einen Treffer aus. Trifft der Klick einen Bindungsstab, gilt das auf dem Bildschirm nähere der beiden Atome. */
  private handlePick(proxy: any, canvasPos?: [number, number]): void {
    let a = proxy && proxy.component === this.component ? proxy.atom : undefined;
    if (!a && proxy?.bond && proxy.component === this.component) {
      const b = proxy.bond;
      const a1 = b.atom1, a2 = b.atom2;
      if (canvasPos) {
        const d = (atom: any) => { const p = this.stage.viewerControls.getPositionOnCanvas(atom.positionToVector3()); return Math.hypot(p.x - canvasPos[0], p.y - canvasPos[1]); };
        a = d(a1) <= d(a2) ? a1 : a2;
      } else a = a1;
    }
    if (!a) { this.pickListeners.forEach((f) => f(null)); return; }
    const isMacro = this.molecule?.kind === 'macro';
    const info: AtomInfo = {
      index: a.index,
      element: a.element.length > 1 ? a.element[0] + a.element.slice(1).toLowerCase() : a.element,
      atomName: isMacro ? a.atomname : '',
      charge: Number.isFinite(a.formalCharge) ? a.formalCharge : 0,
      residue: isMacro ? a.resname : undefined,
      residueNumber: isMacro ? a.resno : undefined,
      chain: isMacro ? a.chainname : undefined,
      position: [this.current[3 * a.index], this.current[3 * a.index + 1], this.current[3 * a.index + 2]],
    };
    this.pickListeners.forEach((f) => f(info));
  }

  onAtomPicked(fn: (info: AtomInfo | null) => void): () => void { this.pickListeners.add(fn); return () => this.pickListeners.delete(fn); }

  // ---------------------------------------------------------------- Kamera

  getCamera(): CameraState {
    const v = this.stage.viewer;
    const q = v.rotationGroup.quaternion, p = v.translationGroup.position;
    return { rotation: [q.x, q.y, q.z, q.w], position: [p.x, p.y, p.z], distance: v.cameraDistance };
  }

  getHomeCamera(): CameraState { return this.home ?? this.getCamera(); }

  applyCamera(state: CameraState, parts: CameraCoupling): void {
    const v = this.stage.viewer;
    if (parts.rotation) v.rotationGroup.quaternion.set(...state.rotation);
    if (parts.translation) v.translationGroup.position.set(...state.position);
    if (parts.zoom) { v.cameraDistance = state.distance; v.updateZoom(); }
    this.updateShift();
    // skipSignal = true: keine Weitergabe an die gekoppelte Ansicht (keine Rückkopplung)
    this.stage.viewerControls.changed(true);
  }

  onCameraChange(fn: () => void): () => void { this.cameraListeners.add(fn); return () => this.cameraListeners.delete(fn); }

  setInsets(insets: { top: number; bottom: number }): void {
    if (Math.abs(insets.top - this.insets.top) < 1 && Math.abs(insets.bottom - this.insets.bottom) < 1) return;
    this.insets = { ...insets };
    this.rebaseHome();
    this.updateShift();
    this.stage.viewer.requestRender();
  }

  /** Freier Bereich zwischen den Leisten: Höhe und Versatz seiner Mitte gegenüber der Bildmitte (px, positiv = tiefer) */
  private freeArea(): { height: number; shift: number } {
    const h = this.stage.viewer.height;
    const sum = this.insets.top + this.insets.bottom;
    // Auf sehr niedrigen Bildschirmen bleibt mindestens ein Drittel der Höhe als Bezug
    const k = sum > 0 ? Math.min(1, (h * 2 / 3) / sum) : 1;
    return { height: h - sum * k, shift: ((this.insets.top - this.insets.bottom) * k) / 2 };
  }

  /**
   * Schiebt die Kamera in der Bildebene, sodass die Drehmitte in der Mitte des freien Bereichs liegt.
   * Drehung, Verschiebung und Abstand (CameraState) bleiben davon unberührt; die Kopplung rechnet unverändert.
   */
  private updateShift(): void {
    const v = this.stage.viewer;
    const tan = Math.tan((v.perspectiveCamera.fov * Math.PI) / 360);
    v.camera.position.y = this.exporting ? 0 : (this.freeArea().shift * 2 * tan * v.cameraDistance) / v.height;
  }

  /** Vergrößert den Abstand, falls das Molekül in der aktuellen Ausrichtung über den freien Bereich hinausragt. */
  private fitToFreeArea(): void {
    if (!this.component) return;
    const v = this.stage.viewer;
    const tan = Math.tan((v.perspectiveCamera.fov * Math.PI) / 360);
    const halfH = this.freeArea().height / 2 - FIT_MARGIN, halfW = v.width / 2 - FIT_MARGIN;
    if (halfH <= 0 || halfW <= 0) return;
    const focal = v.height / 2 / tan;
    const perspective = this.options.projection === 'perspective';
    const macro = this.molecule?.kind === 'macro';
    const t = v.translationGroup.position;
    const p = new NGL.Vector3();
    const ap = this.component.structure.getAtomProxy();
    let need = 0;
    for (let i = 0; i < this.current.length / 3; i++) {
      ap.index = i;
      if (macro && ap.isWater()) continue; // Wasser wird nicht dargestellt
      p.set(this.current[3 * i] + t.x, this.current[3 * i + 1] + t.y, this.current[3 * i + 2] + t.z).applyQuaternion(v.rotationGroup.quaternion);
      const r = this.radiusData[i];
      // Die Kamera steht bei −z: Ein Atom mit kleinerem z liegt näher und erscheint größer
      need = Math.max(need, Math.max((Math.abs(p.y) + r) / halfH, (Math.abs(p.x) + r) / halfW) * focal - (perspective ? p.z : 0));
    }
    if (need > v.cameraDistance) this.stage.viewerControls.distance(need);
  }

  /** Grundansicht: Startausrichtung, zentriert und in den freien Bereich eingepasst. */
  resetView(): void {
    this.stage.viewer.rotationGroup.quaternion.set(...this.homeRotation);
    this.resize();
    this.stage.autoView(0);
    this.fitToFreeArea();
    // Die Grundansicht ist der Bezug für die Kopplung (Verschiebung, Zoom). Nur Laden und Zurücksetzen legen sie fest.
    if (this.component) this.home = this.getCamera();
  }

  /** Einpassen ohne die Grundansicht zu verändern (z. B. „Zentrieren“ ohne Auswahl). */
  autoView(animate = false): void {
    this.resize();
    this.stage.autoView(animate ? 400 : 0);
    if (!animate) this.fitToFreeArea();
  }

  /**
   * Grundansicht für die aktuelle Bildgröße neu bestimmen. Ein selbst gewählter Blick bleibt unverändert;
   * ist der Ausschnitt noch der der Grundansicht, wird er an die neue Größe angepasst (Blickrichtung bleibt).
   */
  rebaseHome(): void {
    if (!this.component) return;
    const cam = this.getCamera(), home = this.home;
    const near = (a: number, b: number) => Math.abs(a - b) <= 1e-4 * Math.max(1, Math.abs(b));
    const atHome = !!home && near(cam.distance, home.distance) && cam.position.every((x, k) => near(x, home.position[k]));
    this.quiet = true;
    try {
      this.resetView();
      this.applyCamera(cam, { rotation: true, zoom: !atHome, translation: !atHome });
    } finally { this.quiet = false; }
  }

  centerOnAtom(index: number): void {
    if (!this.component) return;
    const p = this.current;
    this.stage.animationControls.move(new NGL.Vector3(p[3 * index], p[3 * index + 1], p[3 * index + 2]), 300);
  }

  setStandardView(view: StandardView): void {
    // Blickrichtungen im Koordinatensystem der Datei: „vorne“ = Blick entlang −z auf die XY-Ebene
    const half = Math.SQRT1_2;
    const q: Record<StandardView, [number, number, number, number]> = {
      front: [0, 0, 0, 1],
      back: [0, 1, 0, 0],
      top: [half, 0, 0, half],
      bottom: [-half, 0, 0, half],
      left: [0, half, 0, half],
      right: [0, -half, 0, half],
    };
    const cam = this.getCamera();
    this.stage.viewer.rotationGroup.quaternion.set(...q[view]);
    this.stage.viewerControls.changed();
    if (this.component) {
      const c = this.component.structure.center;
      this.applyCamera({ ...cam, position: [-c.x, -c.y, -c.z] }, { rotation: false, zoom: false, translation: true });
      this.stage.viewerControls.changed();
    }
  }

  private spinning = false;
  setSpin(on: boolean): void { this.spinning = on; this.stage.setSpin(on); }

  // ---------------------------------------------------------------- Export, Größe, Ressourcen

  async exportPng(options: { scale: number; transparent: boolean }): Promise<Blob> {
    // Im Bild gibt es keine Leisten: Molekül in der Bildmitte, danach zurück in den freien Bereich
    this.exporting = true;
    this.updateShift();
    try {
      return await this.stage.makeImage({ factor: options.scale, antialias: true, trim: false, transparent: options.transparent }) as Blob;
    } finally {
      this.exporting = false;
      if (!this.disposed) { this.updateShift(); this.stage.viewer.requestRender(); }
    }
  }

  private applyPixelRatio(): void {
    // Standard: höchstens doppelte Pixeldichte (iPad-Retina), Präsentation: volle Gerätepixeldichte
    const dpr = window.devicePixelRatio || 1;
    const target = this.options.quality === 'presentation' ? Math.min(dpr, 3) : Math.min(dpr, 2);
    const r = this.stage?.viewer?.renderer;
    if (r && Math.abs(r.getPixelRatio() - target) > 1e-3) {
      r.setPixelRatio(target);
      r.setSize(this.stage.viewer.width, this.stage.viewer.height);
      this.stage.viewer.requestRender();
    }
  }

  resize(): void {
    if (this.disposed) return;
    this.stage.handleResize();
    this.applyPixelRatio();
  }

  stats(): RendererStats {
    const v = this.stage.viewer;
    let reprs = 0;
    this.stage.eachRepresentation(() => { reprs++; });
    return {
      atoms: this.component ? this.component.structure.atomStore.count : 0,
      representations: reprs,
      drawCalls: v.renderer?.info?.render?.calls ?? 0,
      pixelRatio: v.renderer?.getPixelRatio?.() ?? 1,
      webgl2: !!v.renderer?.capabilities?.isWebGL2,
    };
  }

  onContextLost(fn: () => void): () => void { this.lostListeners.add(fn); return () => this.lostListeners.delete(fn); }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.loadToken++;
    this.cameraListeners.clear();
    this.pickListeners.clear();
    this.lostListeners.clear();
    this.canvas?.removeEventListener('webglcontextlost', this.onLost);
    this.container.removeEventListener('pointerdown', this.onPointerDown);
    this.container.removeEventListener('pointerup', this.onPointerUp);
    this.container.removeEventListener('pointercancel', this.onPointerUp);
    try { this.stage.setSpin(false); } catch { /* bereits gestoppt */ }
    try { this.stage.removeAllComponents(); } catch { /* nichts zu entfernen */ }
    const renderer = this.stage.viewer?.renderer;
    this.stage.dispose();
    for (const scheme of this.chainSchemes.values()) NGL.ColormakerRegistry.removeScheme(scheme);
    this.chainSchemes.clear();
    // WebGL-Kontext sofort freigeben statt auf die Speicherbereinigung zu warten:
    // Browser erlauben nur eine begrenzte Zahl gleichzeitiger Kontexte (Safari/iPad besonders wenige).
    try { renderer?.forceContextLoss?.(); } catch { /* Kontext bereits verloren */ }
    this.container.replaceChildren();
    this.canvas = null;
    this.stage = null;
    this.component = null;
    this.molecule = null;
    this.original = new Float32Array(0);
    this.current = new Float32Array(0);
    this.radiusData = {};
  }
}

export function createNglRenderer(container: HTMLElement, options: RenderOptions): NglRenderer {
  return new NglRenderer(container, options);
}
