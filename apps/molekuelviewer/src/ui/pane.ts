/**
 * Eine Molekülansicht (Bereich A oder B) mit eigenem Renderer, eigenem Molekül,
 * eigenen Ebenen und eigenen Strukturtransformationen.
 */
import { importBytes, importText, ImportError, LIMITS, TransformStack, formulaOf, distance, angle, type Molecule, type TransformOp } from '../core';
import { fetchEntryText, type CatalogEntry } from '../library/catalog';
import type { AtomInfo, LayerSpec, MoleculeRenderer, RenderOptions, RendererFactory, StandardView } from '../renderer/types';
import { classify, defaultLayers, type MoleculeClass } from './presets';

export type PaneId = 'A' | 'B';

export interface PaneSource { kind: 'catalog'; entry: CatalogEntry }
export interface PaneFile { kind: 'file'; fileName: string }

export interface Measurement { label: string; value: string }

export class Pane {
  readonly id: PaneId;
  readonly root: HTMLElement;
  readonly viewport: HTMLElement;
  private renderer: MoleculeRenderer | null = null;
  molecule: Molecule | null = null;
  source: PaneSource | PaneFile | null = null;
  layers: LayerSpec[] = [];
  blend = 1;
  preset: string | undefined;
  options: RenderOptions;
  transforms: TransformStack | null = null;
  selection: AtomInfo[] = [];
  loading = false;
  spinning = false;
  private unsubscribe: Array<() => void> = [];
  private readonly listeners = new Set<() => void>();
  private cameraHandler: (() => void) | null = null;
  private loadSeq = 0;
  private insets = { top: 0, bottom: 0 };

  constructor(id: PaneId, parent: HTMLElement, private readonly factory: RendererFactory, options: RenderOptions) {
    this.id = id;
    this.options = options;
    this.root = document.createElement('section');
    this.root.className = 'pane';
    this.root.dataset.pane = id;
    this.root.setAttribute('aria-label', `Ansicht ${id}`);
    this.viewport = document.createElement('div');
    this.viewport.className = 'viewport';
    this.root.append(this.viewport);
    parent.append(this.root);
    this.createRenderer();
  }

  private createRenderer(): void {
    this.renderer = this.factory(this.viewport, this.options);
    const r = this.renderer;
    r.setInsets(this.insets);
    this.unsubscribe.push(
      r.onAtomPicked((info) => this.pick(info)),
      r.onCameraChange(() => this.cameraHandler?.()),
      r.onContextLost(() => { this.contextLost = true; this.emit(); }),
    );
  }

  contextLost = false;

  get molClass(): MoleculeClass | null { return this.molecule ? classify(this.molecule) : null; }
  get title(): string {
    if (!this.source) return 'Kein Molekül';
    return this.source.kind === 'catalog' ? this.source.entry.name : this.molecule?.name || this.source.fileName;
  }
  get formula(): string | undefined {
    if (this.source?.kind === 'catalog') return this.source.entry.formula;
    if (this.molecule?.kind === 'small') return formulaOf(this.molecule);
    return undefined;
  }

  onChange(fn: () => void): () => void { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  private emit(): void { this.listeners.forEach((f) => f()); }
  setCameraHandler(fn: (() => void) | null): void { this.cameraHandler = fn; }
  get view(): MoleculeRenderer { if (!this.renderer) throw new Error('Ansicht geschlossen'); return this.renderer; }

  // ---------------------------------------------------------------- Laden

  async loadEntry(entry: CatalogEntry): Promise<void> {
    await this.load(async () => importText(entry.file.split('/').pop()!, await fetchEntryText(entry)), { kind: 'catalog', entry });
  }

  async loadFile(file: File): Promise<void> {
    // Größe vor dem Einlesen prüfen: sehr große Dateien gar nicht erst in den Speicher holen
    if (file.size > LIMITS.maxBytes) {
      throw new ImportError('too-large', `Die Datei ist zu groß (${(file.size / 1048576).toFixed(1)} MB; höchstens ${LIMITS.maxBytes / 1048576} MB).`);
    }
    await this.load(async () => importBytes(file.name, new Uint8Array(await file.arrayBuffer())), { kind: 'file', fileName: file.name });
  }

  /** Lädt ein bereits importiertes Molekül (z. B. dasselbe in beide Ansichten). */
  async loadMolecule(m: Molecule, source: PaneSource | PaneFile): Promise<void> {
    await this.load(async () => m, source);
  }

  private async load(get: () => Promise<Molecule>, source: PaneSource | PaneFile): Promise<void> {
    const seq = ++this.loadSeq;
    this.loading = true;
    this.emit();
    try {
      const m = await get();
      if (seq !== this.loadSeq) return;
      const d = defaultLayers(m);
      const opts: RenderOptions = { ...this.options, assembly: 'AU', showHydrogens: this.options.showHydrogens };
      // Der Renderer lädt transaktional: Scheitert er, bleibt die bisherige Struktur samt Zustand erhalten
      const view = await this.view.load(m, d.layers, d.blend, opts);
      if (seq !== this.loadSeq) return;
      this.molecule = m;
      this.source = source;
      this.layers = d.layers;
      this.blend = d.blend;
      this.preset = d.preset;
      this.options = opts;
      this.transforms = new TransformStack(view.originalPositions);
      this.selection = [];
      this.spinning = false;
    } catch (e) {
      // Überholt oder Ansicht inzwischen geschlossen: regulärer Abbruch, keine Fehlermeldung
      if (seq !== this.loadSeq || this.disposed) return;
      if (e instanceof Error && e.message === 'abgebrochen') return;
      throw e instanceof ImportError ? e : new ImportError('parse', 'Das Molekül konnte nicht angezeigt werden.', e instanceof Error ? e.message : String(e));
    } finally {
      if (seq === this.loadSeq && !this.disposed) { this.loading = false; this.emit(); }
    }
  }

  // ---------------------------------------------------------------- Darstellung

  setLayers(layers: LayerSpec[], preset?: string): void {
    this.layers = layers;
    this.preset = preset;
    this.view.setLayers(layers);
    this.emit();
  }

  setBlend(t: number, silent = false): void {
    this.blend = t;
    this.view.setModelBlend(t);
    if (!silent) this.emit();
  }

  setOptions(o: Partial<RenderOptions>): void {
    this.options = { ...this.options, ...o };
    this.view.setOptions(o);
    // Ausgeblendete H-Atome bzw. die biologische Einheit: Auswahl darf nichts Unsichtbares bzw. Mehrdeutiges enthalten
    if (o.showHydrogens === false && this.selection.some((a) => a.element === 'H')) {
      this.selection = this.selection.filter((a) => a.element !== 'H');
      this.view.setHighlight(this.selection.map((a) => a.index));
    }
    if (o.assembly === 'BU1' && this.selection.length) { this.selection = []; this.view.setHighlight([]); }
    if (o.assembly !== undefined) this.lockedPickHint = false;
    this.emit();
  }

  /**
   * In einer abweichenden biologischen Einheit zeigt die Engine mehrere Kopien derselben Atome.
   * Auswahl, Messung und Strukturbewegung beziehen sich bisher nur auf die asymmetrische Einheit
   * und wären dort mehrdeutig bzw. geometrisch falsch – sie sind deshalb gesperrt (Review W1).
   */
  get assemblyLocked(): boolean { return this.options.assembly === 'BU1'; }

  // ---------------------------------------------------------------- Strukturtransformationen

  applyTransform(op: TransformOp): void {
    if (!this.transforms || this.assemblyLocked) return;
    this.transforms.push(op);
    this.view.setPositions(this.transforms.positions());
    this.refreshSelection();
    this.emit();
  }

  undoTransform(): void {
    if (!this.transforms?.canUndo || this.assemblyLocked) return;
    this.transforms.undo();
    this.view.setPositions(this.transforms.positions());
    this.refreshSelection();
    this.emit();
  }

  resetTransforms(): void {
    if (!this.transforms?.canUndo) return;
    this.transforms.reset();
    this.view.setPositions(this.transforms.positions());
    this.refreshSelection();
    this.emit();
  }

  // ---------------------------------------------------------------- Kamera

  resetView(): void { this.setSpin(false); this.view.resetView(); this.emit(); }
  center(): void {
    if (this.selection.length) this.view.centerOnAtom(this.selection[this.selection.length - 1].index);
    else this.view.autoView(false);
  }
  standardView(v: StandardView): void { this.view.setStandardView(v); }
  setSpin(on: boolean): void { this.spinning = on; this.view.setSpin(on); this.emit(); }

  // ---------------------------------------------------------------- Auswahl und Messung

  /** Tippen auf ein Atom in der gesperrten biologischen Einheit: Hinweis anzeigen statt auswählen */
  lockedPickHint = false;

  private pick(info: AtomInfo | null): void {
    if (this.assemblyLocked) {
      const show = !!info;
      if (show !== this.lockedPickHint) { this.lockedPickHint = show; this.emit(); }
      return;
    }
    if (!info) { if (this.selection.length) this.clearSelection(); return; }
    const existing = this.selection.findIndex((s) => s.index === info.index);
    if (existing >= 0) this.selection.splice(existing, 1);
    else { this.selection.push(info); if (this.selection.length > 3) this.selection.shift(); }
    this.view.setHighlight(this.selection.map((s) => s.index));
    this.emit();
  }

  clearSelection(): void {
    this.selection = [];
    this.view.setHighlight([]);
    this.emit();
  }

  private refreshSelection(): void {
    if (!this.transforms || !this.selection.length) return;
    const p = this.transforms.positions();
    this.selection = this.selection.map((s) => ({ ...s, position: [p[3 * s.index], p[3 * s.index + 1], p[3 * s.index + 2]] as const }));
  }

  measurements(): Measurement[] {
    if (!this.transforms || this.selection.length < 2) return [];
    const p = this.transforms.positions();
    const idx = this.selection.map((s) => s.index);
    const out: Measurement[] = [];
    const fmt = (v: number, d: number) => v.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
    for (let k = 0; k + 1 < idx.length; k++) {
      const d = distance(p, idx[k], idx[k + 1]);
      out.push({ label: `Abstand ${k + 1}–${k + 2}`, value: `${fmt(d * 100, 0)} pm (${fmt(d, 3)} Å)` });
    }
    if (idx.length === 3) out.push({ label: 'Winkel 1–2–3', value: `${fmt(angle(p, idx[0], idx[1], idx[2]), 1)}°` });
    return out;
  }

  // ---------------------------------------------------------------- Lebenszyklus

  /** Baut den Renderer nach einem Verlust des WebGL-Kontexts neu auf und stellt den Zustand wieder her. */
  async rebuild(): Promise<void> {
    const cam = this.renderer?.getCamera();
    const state = {
      molecule: this.molecule, layers: this.layers, blend: this.blend, options: this.options,
      positions: this.transforms?.positions(), selection: this.selection.map((a) => a.index), spinning: this.spinning,
    };
    this.destroyRenderer();
    this.createRenderer();
    this.contextLost = false;
    if (state.molecule) {
      // Gemeinsamer Wiederherstellungspfad: Struktur, Transformation, Kamera, Auswahl, Drehen
      await this.view.load(state.molecule, state.layers, state.blend, state.options);
      if (state.positions && this.transforms?.canUndo) this.view.setPositions(state.positions);
      if (cam) this.view.applyCamera(cam, { rotation: true, zoom: true, translation: true });
      if (state.selection.length) this.view.setHighlight(state.selection);
      if (state.spinning) this.view.setSpin(true);
    }
    this.emit();
  }

  resize(): void { this.renderer?.resize(); }
  /** Nach Größenänderung: Bezug der Kopplung an die neue Bildgröße anpassen */
  rebaseHome(): void { this.renderer?.rebaseHome(); }

  /** Von Kopfleiste und Dock verdeckte Ränder dieser Ansicht (px) */
  setInsets(insets: { top: number; bottom: number }): void { this.insets = insets; this.renderer?.setInsets(insets); }

  private destroyRenderer(): void {
    this.unsubscribe.forEach((u) => u());
    this.unsubscribe = [];
    this.renderer?.dispose();
    this.renderer = null;
  }

  private disposed = false;

  dispose(): void {
    this.disposed = true;
    this.loadSeq++;
    this.destroyRenderer();
    this.listeners.clear();
    this.cameraHandler = null;
    this.molecule = null;
    this.transforms = null;
    this.root.remove();
  }
}
