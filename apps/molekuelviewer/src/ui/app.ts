/**
 * Anwendungsoberfläche: Werkzeugleisten, Molekülauswahl, Ebenen, Transformationen, Split-Ansicht,
 * Kopplung, Präsentationsmodus. Spricht nur mit Pane, Core und der Renderer-Schnittstelle.
 */
import { ACCEPTED_EXTENSIONS, FORMAT_LABEL, ImportError, describeOp, element, type TransformOp } from '../core';
import { CATALOG, CATEGORY_LABEL, findEntry, searchCatalog, type CatalogCategory, type CatalogEntry } from '../library/catalog';
import { blendLabel, clampBlend } from '../renderer/blend';
import type { CameraCoupling, ColorScheme, LayerKind, LayerSpec, Projection, QualityProfile, RenderOptions, RendererFactory, StandardView, Theme } from '../renderer/types';
import { clear, formulaNode, h } from './dom';
import { icon, type IconName } from './icons';
import { Pane, type PaneId } from './pane';
import {
  COLOR_HINT, COLOR_LABEL, KIND_HINT, KIND_LABEL, KIND_PREVIEW, SCOPE_LABEL, SURFACE_LABEL, colorsFor, kindsFor, layer, quickPresets,
} from './presets';
import { installPreviewSprite, preview, type PreviewName } from './previews';

type ToolTab = 'layers' | 'transform' | 'view' | 'info';
interface Coupling extends CameraCoupling { display: boolean }

const STORAGE_KEY = 'sivex-molekuelviewer';
function loadPrefs(): { theme?: Theme; quality?: QualityProfile } {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}'); } catch { return {}; }
}
function savePrefs(p: { theme: Theme; quality: QualityProfile }): void {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(p)); } catch { /* privater Modus: nicht speichern */ }
}

export interface AppOptions { root: HTMLElement; rendererFactory: RendererFactory; initialEntry?: string }

export class App {
  private readonly root: HTMLElement;
  private readonly factory: RendererFactory;
  private readonly stageArea: HTMLElement;
  private readonly topbar: HTMLElement;
  private readonly couplingBar: HTMLElement;
  private readonly dock: HTMLElement;
  private readonly panel: HTMLElement;
  private readonly selectionCard: HTMLElement;
  private readonly toasts: HTMLElement;
  private readonly dropOverlay: HTMLElement;
  private readonly fileInput: HTMLInputElement;
  private readonly exitPresentation: HTMLButtonElement;
  private panes: Pane[] = [];
  private active: PaneId = 'A';
  private split = false;
  private presenting = false;
  private panelOpen = false;
  private tab: ToolTab = 'layers';
  private expandedLayer: string | null = null;
  private addingLayer = false;
  private rotateStep = 90;
  private exportScale = 2;
  private exportTransparent = false;
  private coupling: Coupling = { rotation: true, zoom: true, translation: false, display: false };
  private theme: Theme;
  private quality: QualityProfile;
  private projection: Projection = 'perspective';
  private catalogDialog: HTMLDialogElement | null = null;
  private helpDialog: HTMLDialogElement | null = null;
  private catalogCategory: CatalogCategory | 'alle' = 'alle';
  private catalogTarget: PaneId = 'A';
  private renderQueued = false;
  private resizeObserver: ResizeObserver;
  private syncing = false;
  /** Global registrierte Ereignisbehandler – werden in dispose() wieder entfernt */
  private readonly cleanup: Array<() => void> = [];
  private listen<K extends keyof WindowEventMap>(target: Window, type: K, fn: (e: WindowEventMap[K]) => void): void;
  private listen<K extends keyof DocumentEventMap>(target: Document, type: K, fn: (e: DocumentEventMap[K]) => void): void;
  private listen(target: Window | Document, type: string, fn: (e: Event) => void): void {
    target.addEventListener(type, fn);
    this.cleanup.push(() => target.removeEventListener(type, fn));
  }
  private pendingFocus: string | null = null;
  private firstHint: HTMLElement | null = null;

  constructor(opts: AppOptions) {
    this.root = opts.root;
    this.factory = opts.rendererFactory;
    const prefs = loadPrefs();
    this.theme = prefs.theme ?? (matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    this.quality = prefs.quality ?? 'standard';
    installPreviewSprite();
    this.root.classList.add('app');
    this.root.dataset.theme = this.theme;

    this.stageArea = h('main', { class: 'stage-area', 'aria-label': '3D-Ansicht' });
    this.topbar = h('header', { class: 'topbar chrome' });
    this.couplingBar = h('div', { class: 'coupling', role: 'group', 'aria-label': 'Kopplung der beiden Ansichten' });
    this.dock = h('nav', { class: 'dock chrome', 'aria-label': 'Darstellung und Ansicht' });
    this.panel = h('aside', { class: 'tools chrome', 'aria-label': 'Werkzeuge', hidden: true });
    this.selectionCard = h('div', { class: 'selection-card chrome', role: 'region', 'aria-label': 'Ausgewählte Atome', hidden: true });
    this.toasts = h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' });
    this.dropOverlay = h('div', { class: 'drop-overlay', hidden: true }, h('div', {}, icon('open', 36), h('p', {}, 'Datei hier ablegen'), h('small', {}, 'SDF, MOL, MOL2, XYZ, PDB oder mmCIF – wird nur in diesem Browser geöffnet')));
    this.fileInput = h('input', { type: 'file', accept: ACCEPTED_EXTENSIONS.join(','), class: 'visually-hidden', tabindex: -1, 'aria-hidden': 'true' });
    this.exitPresentation = h('button', { class: 'exit-presentation', type: 'button', title: 'Präsentation beenden (Esc)', onClick: () => this.setPresenting(false) }, icon('minimize'), h('span', {}, 'Beenden'));
    this.root.append(this.stageArea, this.topbar, this.dock, this.panel, this.selectionCard, this.toasts, this.dropOverlay, this.fileInput, this.exitPresentation);

    this.fileInput.addEventListener('change', () => {
      const f = this.fileInput.files?.[0];
      if (f) void this.openFile(f, this.catalogTarget);
      this.fileInput.value = '';
    });
    this.bindDragAndDrop();
    this.bindKeyboard();
    this.listen(document, 'fullscreenchange', () => { if (!document.fullscreenElement && this.presenting) this.setPresenting(false); });

    this.addPane('A');
    this.resizeObserver = new ResizeObserver(() => { this.panes.forEach((p) => { p.resize(); p.rebaseHome(); }); this.measureChrome(); });
    this.resizeObserver.observe(this.stageArea);
    this.resizeObserver.observe(this.topbar);
    this.resizeObserver.observe(this.dock);
    this.render();
    this.showFirstHint();
    const first = findEntry(opts.initialEntry ?? '') ?? findEntry('ethanol')!;
    void this.loadEntry(first, 'A');
  }

  // ================================================================ Ansichten

  private options(): RenderOptions {
    return { showHydrogens: true, aromaticStyle: 'ring', quality: this.quality, theme: this.theme, projection: this.projection, assembly: 'AU', showAxes: false };
  }

  private addPane(id: PaneId): Pane {
    const pane = new Pane(id, this.stageArea, this.factory, this.options());
    pane.onChange(() => this.queueRender());
    pane.setCameraHandler(() => this.syncCamera(pane));
    pane.root.addEventListener('pointerdown', () => { if (this.active !== id) { this.active = id; this.queueRender(); } }, { capture: true });
    const badge = h('div', { class: 'pane-badge' });
    pane.root.append(badge);
    this.panes.push(pane);
    return pane;
  }

  private pane(id: PaneId = this.active): Pane { return this.panes.find((p) => p.id === id) ?? this.panes[0]; }
  private other(): Pane | undefined { return this.split ? this.panes.find((p) => p.id !== this.active) : undefined; }

  /** Ansichten, auf die eine Darstellungsänderung wirkt (gekoppelt: beide, sofern gleicher Molekültyp). */
  private displayTargets(): Pane[] {
    const a = this.pane();
    const o = this.other();
    return o && this.coupling.display && o.molecule && o.molClass === a.molClass ? [a, o] : [a];
  }

  async setSplit(on: boolean): Promise<void> {
    if (on === this.split) return;
    this.split = on;
    if (on) {
      const a = this.pane('A');
      this.stageArea.classList.add('split');
      const b = this.addPane('B');
      a.resize();
      a.rebaseHome();
      this.queueRender();
      requestAnimationFrame(() => this.panes.forEach((p) => p.resize()));
      if (a.molecule && a.source) {
        try {
          await b.loadMolecule(a.molecule, a.source);
          // Inzwischen wieder geschlossen (z. B. S schnell zweimal): regulärer Abbruch
          if (!this.split || !this.panes.includes(b)) return;
          // B startet in seiner eigenen Grundansicht; nur gekoppelte Anteile folgen A (relativ, wie bei jeder Synchronisation)
          this.syncCamera(a);
        } catch (e) { if (this.panes.includes(b)) this.showError(e); }
      }
    } else {
      const b = this.panes.find((p) => p.id === 'B');
      if (b) { b.dispose(); this.panes = this.panes.filter((p) => p !== b); }
      this.active = 'A';
      this.stageArea.classList.remove('split');
      requestAnimationFrame(() => { const a = this.pane('A'); a.resize(); a.rebaseHome(); });
    }
    this.queueRender();
  }

  private syncCamera(src: Pane): void {
    if (this.syncing || !this.split) return;
    const c = this.coupling;
    if (!c.rotation && !c.zoom && !c.translation) return;
    const dst = this.panes.find((p) => p !== src);
    if (!dst || !dst.molecule || !src.molecule) return;
    this.syncing = true;
    try {
      const s = src.view.getCamera(), sh = src.view.getHomeCamera(), dh = dst.view.getHomeCamera();
      // Verschiebung und Zoom relativ zur jeweiligen Grundansicht. Der Versatz wird mit dem Größenverhältnis
      // der Grundansichten skaliert: Ein Viertel Bildbreite in A ist auch ein Viertel Bildbreite in B.
      const scale = dh.distance / sh.distance;
      const position = [0, 1, 2].map((k) => dh.position[k] + (s.position[k] - sh.position[k]) * scale) as [number, number, number];
      const distance = dh.distance * (s.distance / sh.distance);
      dst.view.applyCamera({ rotation: s.rotation, position, distance }, { rotation: c.rotation, zoom: c.zoom, translation: c.translation });
    } finally { this.syncing = false; }
  }

  // ================================================================ Laden

  async loadEntry(entry: CatalogEntry, target: PaneId = this.active): Promise<void> {
    try { await this.pane(target).loadEntry(entry); }
    catch (e) { this.showError(e); }
  }

  async openFile(file: File, target: PaneId = this.active): Promise<void> {
    try {
      const pane = this.pane(target);
      await pane.loadFile(file);
      const m = pane.molecule;
      if (m) {
        this.toast(`„${file.name}“ geöffnet (${FORMAT_LABEL[m.format]}).`, 'ok');
        for (const w of m.warnings) this.toast(w, 'warn');
      }
    } catch (e) { this.showError(e); }
  }

  private showError(e: unknown): void {
    if (e instanceof ImportError) this.toast(e.message, 'bad', e.detail);
    else this.toast('Es ist ein unerwarteter Fehler aufgetreten.', 'bad', e instanceof Error ? e.message : String(e));
  }

  toast(message: string, kind: 'ok' | 'warn' | 'bad' = 'ok', detail = ''): void {
    const el = h('div', { class: `toast ${kind}`, role: kind === 'bad' ? 'alert' : 'status' },
      icon(kind === 'bad' || kind === 'warn' ? 'warning' : 'info', 18),
      h('div', {}, h('p', {}, message), detail ? h('small', {}, detail) : null),
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Meldung schließen', onClick: () => el.remove() }, icon('close', 16)));
    this.toasts.append(el);
    while (this.toasts.children.length > 4) this.toasts.firstElementChild?.remove();
    window.setTimeout(() => el.remove(), kind === 'bad' ? 12000 : 6000);
  }

  // ================================================================ Bedienung

  private bindDragAndDrop(): void {
    let depth = 0;
    const hasFiles = (e: DragEvent) => !!e.dataTransfer && [...e.dataTransfer.types].includes('Files');
    this.listen(window, 'dragenter', (e) => { if (!hasFiles(e)) return; depth++; this.dropOverlay.hidden = false; });
    this.listen(window, 'dragleave', () => { depth = Math.max(0, depth - 1); if (!depth) this.dropOverlay.hidden = true; });
    this.listen(window, 'dragover', (e) => { if (hasFiles(e)) { e.preventDefault(); e.dataTransfer!.dropEffect = 'copy'; } });
    this.listen(window, 'drop', (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0; this.dropOverlay.hidden = true;
      const files = [...(e.dataTransfer?.files ?? [])];
      if (!files.length) return;
      if (files.length > 1) this.toast('Es wird nur die erste Datei geöffnet.', 'warn');
      // Im geteilten Modus in die Ansicht unter dem Mauszeiger laden
      const under = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest<HTMLElement>('.pane')?.dataset.pane as PaneId | undefined;
      if (under) this.active = under;
      this.catalogDialog?.close();
      void this.openFile(files[0], under ?? this.active);
    });
  }

  private bindKeyboard(): void {
    this.listen(document, 'keydown', (e) => {
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, select, [contenteditable]') && e.key !== 'Escape') return;
      if (document.querySelector('dialog[open]') && e.key !== 'Escape') return;
      const p = this.pane();
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); p.undoTransform(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      switch (e.key) {
        case 'Escape':
          if (this.presenting) this.setPresenting(false);
          else if (this.panelOpen) this.togglePanel(false);
          else if (p.selection.length) p.clearSelection();
          return;
        case '1': this.setBlend(0, true); break;
        case '2': this.setBlend(1, true); break;
        case '3': this.setBlend(2, true); break;
        case 'h': case 'H': this.toggleHydrogens(); break;
        case 'r': case 'R': p.resetView(); break;
        case 'c': case 'C': p.center(); break;
        case 'd': case 'D': p.setSpin(!p.spinning); break;
        case 'p': case 'P': this.setPresenting(!this.presenting); break;
        case 's': case 'S': void this.setSplit(!this.split); break;
        case 'o': case 'O': this.openCatalog(); break;
        case 'w': case 'W': this.togglePanel(); break;
        case '?': this.openHelp(); break;
        default: return;
      }
      e.preventDefault();
    });
  }

  setBlend(t: number, commit: boolean): void {
    const v = clampBlend(t);
    for (const p of this.displayTargets()) if (p.molecule && p.layers.some((l) => l.kind === 'model')) p.setBlend(v, !commit);
    if (!commit) this.updateBlendLabel(v);
  }

  private toggleHydrogens(): void {
    const show = !this.pane().options.showHydrogens;
    for (const p of this.displayTargets()) p.setOptions({ showHydrogens: show });
  }

  private applyPreset(id: string): void {
    for (const p of this.displayTargets()) {
      if (!p.molecule) continue;
      const preset = quickPresets(p.molecule).find((q) => q.id === id);
      if (!preset) continue;
      p.setLayers(preset.layers(), id);
      if (preset.blend !== undefined) p.setBlend(preset.blend);
    }
  }

  private setPrimaryColor(color: ColorScheme): void {
    for (const p of this.displayTargets()) {
      if (!p.layers.length) continue;
      const [first, ...rest] = p.layers;
      if (!colorsFor(p.molClass ?? 'small', first.kind).includes(color)) continue;
      p.setLayers([{ ...first, color }, ...rest], p.preset);
    }
  }

  private toggleLigands(): void {
    // Zielzustand aus der aktiven Ansicht ableiten und auf alle Ziele anwenden (nicht jede einzeln umkehren)
    const show = !this.pane().layers.find((l) => l.kind === 'ligands')?.visible;
    for (const p of this.displayTargets()) {
      if (!(p.molecule?.macro?.hetGroups.length)) continue;
      const lig = p.layers.find((l) => l.kind === 'ligands');
      if (lig) p.setLayers(p.layers.map((l) => (l === lig ? { ...l, visible: show } : l)), p.preset);
      else if (show) p.setLayers([...p.layers, layer('ligands')], p.preset);
    }
  }

  private togglePanel(force?: boolean): void {
    const was = this.panelOpen;
    this.panelOpen = force ?? !this.panelOpen;
    if (was && !this.panelOpen) this.pendingFocus = 'tools';
    if (!was && this.panelOpen) this.pendingFocus = `tab-${this.tab}`;
    this.queueRender();
  }

  setPresenting(on: boolean): void {
    this.presenting = on;
    this.root.classList.toggle('presenting', on);
    if (on) {
      const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
      try {
        if (el.requestFullscreen && document.fullscreenEnabled) void el.requestFullscreen().catch(() => { /* z. B. iframe ohne Berechtigung: maximierte Ansicht genügt */ });
        else el.webkitRequestFullscreen?.();
      } catch { /* Vollbild nicht verfügbar */ }
      this.exitPresentation.focus();
    } else if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    }
    requestAnimationFrame(() => { this.panes.forEach((p) => p.resize()); this.measureChrome(); });
  }

  private setTheme(theme: Theme): void {
    this.theme = theme;
    this.root.dataset.theme = theme;
    this.panes.forEach((p) => p.setOptions({ theme }));
    savePrefs({ theme, quality: this.quality });
  }

  private setQuality(quality: QualityProfile): void {
    this.quality = quality;
    this.panes.forEach((p) => p.setOptions({ quality }));
    savePrefs({ theme: this.theme, quality });
  }

  private setProjection(projection: Projection): void {
    this.projection = projection;
    this.panes.forEach((p) => p.setOptions({ projection }));
  }

  private async exportImage(): Promise<void> {
    const p = this.pane();
    if (!p.molecule) return;
    try {
      const blob = await p.view.exportPng({ scale: this.exportScale, transparent: this.exportTransparent });
      const url = URL.createObjectURL(blob);
      const a = h('a', { href: url, download: `${p.title.replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'molekuel'}.png` });
      document.body.append(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      this.toast('Bild gespeichert.', 'ok');
    } catch (e) {
      this.toast('Das Bild konnte nicht erzeugt werden.', 'bad', e instanceof Error ? e.message : '');
    }
  }

  // ================================================================ Darstellung der Oberfläche

  private queueRender(): void {
    if (this.renderQueued) return;
    this.renderQueued = true;
    requestAnimationFrame(() => { this.renderQueued = false; this.render(); });
  }

  private render(): void {
    const focusKey = (document.activeElement as HTMLElement | null)?.dataset?.key;
    this.renderTopbar();
    this.renderCoupling();
    this.renderDock();
    this.renderPanel();
    this.renderSelection();
    this.renderPaneBadges();
    this.measureChrome();
    const key = this.pendingFocus ?? focusKey;
    this.pendingFocus = null;
    if (key) this.root.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
  }

  /** Einmaliger Hinweis für den Einstieg (bleibt nach dem Schließen dauerhaft aus, nur lokal gemerkt). */
  private showFirstHint(): void {
    try { if (localStorage.getItem(STORAGE_KEY + '-hinweis')) return; } catch { /* ohne Speicher: Hinweis zeigen */ }
    const done = () => {
      this.firstHint?.remove(); this.firstHint = null;
      try { localStorage.setItem(STORAGE_KEY + '-hinweis', '1'); } catch { /* privater Modus */ }
    };
    this.firstHint = h('div', { class: 'first-hint chrome', role: 'note' },
      icon('hand', 20), h('span', {}, 'Ziehen dreht. Zwei Finger zoomen. Tippen wählt ein Atom.'),
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Hinweis schließen', 'data-key': 'hint-close', onClick: done }, icon('close', 16)));
    this.root.append(this.firstHint);
    this.stageArea.addEventListener('pointerdown', () => window.setTimeout(done, 4000), { once: true });
  }

  /** Pfeiltasten-Navigation für Radiogruppen und Reiter (ARIA: nur das gewählte Element ist per Tab erreichbar). */
  private roving(group: HTMLElement, selectedAttr: 'aria-checked' | 'aria-selected' | 'aria-pressed'): HTMLElement {
    const items = () => [...group.querySelectorAll<HTMLButtonElement>(':scope > button:not([disabled])')];
    const all = items();
    const current = all.find((b) => b.getAttribute(selectedAttr) === 'true') ?? all[0];
    for (const b of all) b.tabIndex = b === current ? 0 : -1;
    group.addEventListener('keydown', (e) => {
      const list = items();
      const i = list.indexOf(document.activeElement as HTMLButtonElement);
      if (i < 0) return;
      let j = -1;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = (i + 1) % list.length;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = (i - 1 + list.length) % list.length;
      else if (e.key === 'Home') j = 0;
      else if (e.key === 'End') j = list.length - 1;
      if (j < 0) return;
      e.preventDefault();
      e.stopPropagation();
      this.pendingFocus = list[j].dataset.key ?? null;
      list[j].focus();
      list[j].click();
    });
    return group;
  }

  private btn(key: string, iconName: IconName | null, label: string, onClick: () => void, opts: { pressed?: boolean; title?: string; compact?: boolean; disabled?: boolean; cls?: string } = {}): HTMLButtonElement {
    const b = h('button', {
      type: 'button', class: `btn${opts.compact ? ' compact' : ''}${opts.cls ? ' ' + opts.cls : ''}`, 'data-key': key,
      title: opts.title ?? label, 'aria-label': label, 'aria-pressed': opts.pressed === undefined ? undefined : String(opts.pressed), disabled: opts.disabled,
      onClick: () => onClick(),
    }, iconName ? icon(iconName) : null, h('span', { class: 'label' }, label));
    return b;
  }

  private seg<T extends string>(key: string, label: string, values: readonly T[], current: T, names: Record<T, string>, onPick: (v: T) => void, hints?: Partial<Record<T, string>>): HTMLElement {
    return this.roving(h('div', { class: 'seg', role: 'radiogroup', 'aria-label': label },
      ...values.map((v) => h('button', {
        type: 'button', role: 'radio', 'aria-checked': String(v === current), 'data-key': `${key}-${v}`, title: hints?.[v] ?? names[v],
        onClick: () => { if (v !== current) onPick(v); },
      }, names[v]))), 'aria-checked');
  }

  private renderTopbar(): void {
    const p = this.pane();
    const chip = h('button', { type: 'button', class: 'mol-chip', 'data-key': 'catalog', title: 'Molekül auswählen (O)', onClick: () => this.openCatalog() },
      icon('atom', 22),
      h('span', { class: 'mol-name' }, this.split ? h('b', { class: 'pane-tag' }, p.id) : null, p.loading ? 'Wird geladen …' : p.title),
      p.formula ? formulaNode(p.formula) : null,
      icon('chevron', 18));
    const open = this.btn('open', 'open', 'Datei öffnen', () => { this.catalogTarget = this.active; this.fileInput.click(); }, { title: 'Eigene Datei öffnen (SDF, MOL, MOL2, XYZ, PDB, mmCIF)' });
    const left = h('div', { class: 'bar-group' }, chip, open);
    const right = h('div', { class: 'bar-group' },
      this.seg('mode', 'Ansichtsmodus', ['single', 'split'] as const, this.split ? 'split' : 'single', { single: 'Einzelansicht', split: 'Vergleichen' }, (v) => void this.setSplit(v === 'split'), { single: 'Eine Ansicht (S)', split: 'Zwei Moleküle nebeneinander vergleichen (S)' }),
      this.btn('present', 'presentation', 'Präsentation', () => this.setPresenting(true), { title: 'Ablenkungsfreie Vollbildansicht (P)' }),
      this.btn('theme', this.theme === 'dark' ? 'sun' : 'moon', this.theme === 'dark' ? 'Hell' : 'Dunkel', () => this.setTheme(this.theme === 'dark' ? 'light' : 'dark'), { compact: true, title: 'Hell- oder Dunkelmodus' }),
      this.btn('tools', 'tools', 'Werkzeuge', () => this.togglePanel(), { pressed: this.panelOpen, title: 'Ebenen, Drehen und Spiegeln, Ansicht, Strukturinfo (W)' }),
      this.btn('help', 'help', 'Hilfe', () => this.openHelp(), { compact: true, title: 'Bedienhilfe (?)' }));
    clear(this.topbar);
    this.topbar.append(left, right, h('div', { class: 'coupling-break', hidden: !this.split }), this.couplingBar);
  }

  private renderCoupling(): void {
    clear(this.couplingBar);
    this.couplingBar.hidden = !this.split;
    if (!this.split) return;
    const c = this.coupling;
    const chip = (key: keyof Coupling, label: string, hint: string) => h('button', {
      type: 'button', class: 'chip', 'aria-pressed': String(c[key]), 'data-key': `couple-${key}`, title: hint,
      onClick: () => { this.coupling = { ...c, [key]: !c[key] }; if (key !== 'display' && !c[key]) this.syncCamera(this.pane()); this.queueRender(); },
    }, label);
    this.couplingBar.append(h('span', { class: 'coupling-label' }, icon(c.rotation || c.zoom || c.translation || c.display ? 'link' : 'unlink', 16), 'Gekoppelt:'),
      chip('rotation', 'Blickrichtung', 'Drehen in einer Ansicht dreht die andere mit'),
      chip('zoom', 'Maßstab', 'Vergrößern wirkt in beiden Ansichten (im Verhältnis zur jeweiligen Grundansicht)'),
      chip('translation', 'Bildausschnitt', 'Verschieben wirkt in beiden Ansichten (im Verhältnis zur jeweiligen Grundansicht)'),
      chip('display', 'Darstellung', 'Modellregler, H-Atome, Schnellwahl und Liganden wirken in beiden Ansichten'));
  }

  private renderPaneBadges(): void {
    for (const p of this.panes) {
      p.root.classList.toggle('active', this.split && p.id === this.active);
      const badge = p.root.querySelector('.pane-badge')!;
      clear(badge);
      if (this.split) {
        badge.append(h('b', {}, p.id), h('span', {}, p.title));
      }
      let lost = p.root.querySelector('.context-lost');
      if (p.contextLost && !lost) {
        lost = h('div', { class: 'context-lost' }, h('p', {}, 'Die Grafikausgabe wurde vom Browser zurückgesetzt (zu wenig Grafikspeicher).'),
          this.btn(`rebuild-${p.id}`, 'reload', 'Darstellung neu aufbauen', () => void p.rebuild().catch((e) => this.showError(e))));
        p.root.append(lost);
      } else if (!p.contextLost && lost) lost.remove();
    }
  }

  /**
   * Unterkante der Kopfleiste (inkl. Umbruch und Kopplungsleiste) als CSS-Variable für Etiketten, Werkzeuge und Meldungen;
   * verdeckte Ränder je Ansicht für das Einpassen des Moleküls (im Präsentationsmodus keine).
   */
  private measureChrome(): void {
    const bottom = Math.ceil(this.topbar.getBoundingClientRect().bottom);
    this.root.style.setProperty('--chrome-top', `${bottom + 8}px`);
    const dock = this.dock.getBoundingClientRect();
    for (const p of this.panes) {
      const { top, bottom: paneBottom } = p.root.getBoundingClientRect();
      p.setInsets({ top: Math.max(0, bottom - top), bottom: dock.height ? Math.max(0, paneBottom - dock.top) : 0 });
      p.root.style.setProperty('--badge-top', `${Math.max(10, bottom + 8 - top)}px`);
    }
  }

  private blendLabelEl: HTMLElement | null = null;
  private updateBlendLabel(v: number): void { if (this.blendLabelEl) this.blendLabelEl.textContent = blendLabel(v); }

  private renderDock(): void {
    clear(this.dock);
    const p = this.pane();
    const m = p.molecule;
    if (!m) { this.dock.append(h('p', { class: 'dock-empty' }, p.loading ? 'Molekül wird geladen …' : 'Bitte ein Molekül auswählen.')); return; }
    const cls = p.molClass!;
    const groups: HTMLElement[] = [];
    const hasModel = p.layers.some((l) => l.kind === 'model' && l.visible);
    if (this.split) {
      // Bearbeitungsziel sichtbar und per Tastatur wählbar (alle Dock- und Werkzeugaktionen wirken darauf)
      groups.push(h('div', { class: 'dock-group target' }, h('span', { class: 'group-label' }, 'Bearbeiten'),
        this.seg<PaneId>('target', 'Bearbeitete Ansicht', ['A', 'B'], this.active, { A: 'A', B: 'B' }, (v) => { this.active = v; this.pendingFocus = `target-${v}`; this.queueRender(); },
          { A: `Ansicht A bearbeiten: ${this.pane('A').title}`, B: `Ansicht B bearbeiten: ${this.pane('B').title}` })));
    }

    if (cls !== 'small') {
      const presets = quickPresets(m);
      groups.push(this.roving(h('div', { class: 'dock-group presets', role: 'radiogroup', 'aria-label': 'Darstellungsform (ersetzt die aktuellen Ebenen)' },
        ...presets.map((q) => h('button', {
          type: 'button', class: 'preset', role: 'radio', 'aria-checked': String(p.preset === q.id), 'data-key': `preset-${q.id}`, title: `${q.hint} – ersetzt die aktuellen Ebenen`,
          onClick: () => this.applyPreset(q.id),
        }, preview(q.preview, 44), h('span', {}, q.label)))), 'aria-checked'));
      const first = p.layers[0];
      if (first) {
        const colors: ColorScheme[] = colorsFor(cls, first.kind).filter((c) => c !== 'uniform');
        groups.push(h('div', { class: 'dock-group' }, h('span', { class: 'group-label' }, 'Farbe'),
          this.seg<ColorScheme>('color', 'Farbgebung', colors, colors.includes(first.color) ? first.color : colors[0], COLOR_LABEL, (c) => this.setPrimaryColor(c), COLOR_HINT)));
      }
    }

    if (hasModel) {
      const stops: Array<[number, PreviewName, string]> = [[0, 'stick', 'Stab'], [1, 'ballstick', 'Kugel-Stab'], [2, 'spacefill', 'Kalotte']];
      const slider = h('input', {
        type: 'range', min: 0, max: 2, step: 0.01, value: String(p.blend), class: 'blend-slider', 'data-key': 'blend',
        'aria-label': 'Modell: Stab – Kugel-Stab – Kalotte', 'aria-valuetext': blendLabel(p.blend),
      });
      slider.addEventListener('input', () => { const v = Number(slider.value); slider.setAttribute('aria-valuetext', blendLabel(v)); this.setBlend(v, false); });
      slider.addEventListener('change', () => this.setBlend(Number(slider.value), true));
      this.blendLabelEl = h('span', { class: 'blend-label' }, blendLabel(p.blend));
      groups.push(h('div', { class: 'dock-group blend' },
        h('div', { class: 'blend-stops' }, ...stops.map(([t, pv, label]) => h('button', {
          type: 'button', class: 'stop', 'data-key': `stop-${t}`, 'aria-pressed': String(Math.abs(p.blend - t) < 0.02),
          title: `${label}modell (${t + 1})`, onClick: () => { slider.value = String(t); this.setBlend(t, true); },
        }, preview(pv, 40), h('span', {}, label)))),
        slider, this.blendLabelEl));
    }

    const toggles: HTMLElement[] = [];
    const hasH = m.kind === 'small' ? m.atoms.some((a) => a.element === 'H') : !!m.macro?.hasHydrogens;
    if (hasH) toggles.push(this.btn('hydrogens', 'atom', 'H-Atome', () => this.toggleHydrogens(), { pressed: p.options.showHydrogens, title: 'Wasserstoffatome ein- oder ausblenden (H)' }));
    if (cls !== 'small' && (m.macro?.hetGroups.length ?? 0) > 0) {
      const lig = p.layers.find((l) => l.kind === 'ligands');
      toggles.push(this.btn('ligands', 'box', 'Liganden', () => this.toggleLigands(), { pressed: !!lig?.visible, title: `Liganden zeigen: ${m.macro!.hetGroups.slice(0, 6).join(', ')}` }));
    }
    toggles.push(this.btn('spin', 'spin', 'Drehen', () => p.setSpin(!p.spinning), { pressed: p.spinning, title: 'Automatisch drehen (D)' }));
    groups.push(h('div', { class: 'dock-group' }, ...toggles));
    groups.push(h('div', { class: 'dock-group' },
      this.btn('center', 'center', 'Zentrieren', () => p.center(), { title: 'Molekül bzw. ausgewähltes Atom in die Mitte (C)' }),
      this.btn('reset', 'reset', 'Ansicht zurücksetzen', () => p.resetView(), { title: `Blickrichtung und Zoom${this.split ? ` von Ansicht ${p.id}` : ''} zurücksetzen (R)` }),
      this.btn('photo', 'camera', 'Bild', () => void this.exportImage(), { title: 'Ansicht als PNG-Bild speichern' })));
    this.dock.append(...groups);
  }

  private renderSelection(): void {
    const p = this.pane();
    clear(this.selectionCard);
    if (p.assemblyLocked && p.lockedPickHint) {
      this.selectionCard.hidden = false;
      this.selectionCard.append(h('p', { class: 'hint' }, 'Biologische Einheit: Hier erscheinen Kopien derselben Atome. Auswahl, Messen sowie Drehen und Spiegeln sind deshalb gesperrt. Zum Messen unter „Werkzeuge → Ansicht“ die asymmetrische Einheit wählen.'));
      return;
    }
    this.selectionCard.hidden = !p.selection.length;
    if (!p.selection.length) return;
    const list = h('ol', {}, ...p.selection.map((s) => {
      const el = s.element;
      const name = el ? (findElementName(el)) : '';
      const res = s.residue ? ` · ${s.residue} ${s.residueNumber ?? ''}${s.chain ? ' (Kette ' + s.chain + ')' : ''}` : '';
      const q = s.charge ? h('sup', {}, chargeText(s.charge)) : null;
      const qText = s.charge ? ` · Formalladung ${s.charge > 0 ? '+' : '−'}${Math.abs(s.charge)}` : '';
      return h('li', {}, h('b', {}, el, q), ` ${name}${s.atomName ? ' ' + s.atomName : ''}${res}${qText}`);
    }));
    const meas = p.measurements();
    this.selectionCard.append(
      h('div', { class: 'card-head' }, icon('ruler', 18), h('strong', {}, 'Auswahl'), h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Auswahl aufheben', title: 'Auswahl aufheben (Esc)', onClick: () => p.clearSelection() }, icon('close', 16))),
      list,
      meas.length ? h('dl', {}, ...meas.flatMap((x) => [h('dt', {}, x.label), h('dd', {}, x.value)])) : h('p', { class: 'hint' }, 'Weitere Atome antippen: zwei für den Abstand, drei für den Winkel.'),
      h('div', { class: 'card-actions' }, this.btn('sel-center', 'center', 'Auf Atom zentrieren', () => p.center())));
  }

  // ---------------------------------------------------------------- Werkzeugbereich

  private renderPanel(): void {
    this.panel.hidden = !this.panelOpen;
    clear(this.panel);
    if (!this.panelOpen) return;
    const tabs: Array<[ToolTab, IconName, string]> = [['layers', 'layers', 'Ebenen'], ['transform', 'move3d', 'Drehen & Spiegeln'], ['view', 'eye', 'Ansicht'], ['info', 'info', 'Strukturinfo']];
    const head = h('div', { class: 'panel-head' },
      this.roving(h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Werkzeuge' }, ...tabs.map(([id, ic, label]) => h('button', {
        type: 'button', role: 'tab', 'aria-selected': String(this.tab === id), 'aria-controls': 'werkzeug-inhalt', 'data-key': `tab-${id}`, onClick: () => { this.tab = id; this.queueRender(); },
      }, icon(ic, 18), h('span', {}, label)))), 'aria-selected'),
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Werkzeuge schließen', title: 'Schließen (Esc)', 'data-key': 'panel-close', onClick: () => this.togglePanel(false) }, icon('close')));
    const body = h('div', { class: 'panel-body', role: 'tabpanel', id: 'werkzeug-inhalt' });
    const p = this.pane();
    if (this.split) body.append(h('p', { class: 'panel-target' }, `Bearbeitet wird Ansicht ${p.id}: ${p.title}`));
    if (!p.molecule) body.append(h('p', { class: 'hint' }, 'Kein Molekül geladen.'));
    else if (this.tab === 'layers') this.renderLayersTab(body, p);
    else if (this.tab === 'transform') this.renderTransformTab(body, p);
    else if (this.tab === 'view') this.renderViewTab(body, p);
    else this.renderInfoTab(body, p);
    this.panel.append(head, body);
  }

  private renderLayersTab(body: HTMLElement, p: Pane): void {
    const cls = p.molClass!;
    body.append(h('p', { class: 'hint' }, 'Mehrere Darstellungen lassen sich übereinanderlegen, z. B. Bänder mit durchsichtiger Oberfläche.'));
    const list = h('ul', { class: 'layer-list' });
    for (const l of p.layers) {
      const open = this.expandedLayer === l.id;
      const update = (patch: Partial<LayerSpec>) => p.setLayers(p.layers.map((x) => (x.id === l.id ? { ...x, ...patch } : x)));
      const row = h('li', { class: `layer${open ? ' open' : ''}${l.visible ? '' : ' hidden-layer'}` },
        h('div', { class: 'layer-row' },
          h('button', { type: 'button', class: 'layer-main', 'aria-expanded': String(open), 'data-key': `layer-${l.id}`, title: 'Einstellungen dieser Ebene', onClick: () => { this.expandedLayer = open ? null : l.id; this.queueRender(); } },
            preview(l.kind === 'model' ? (p.blend < 0.5 ? 'stick' : p.blend > 1.5 ? 'spacefill' : 'ballstick') : KIND_PREVIEW[l.kind], 44),
            h('span', {}, h('b', {}, KIND_LABEL[l.kind]), h('small', {}, `${COLOR_LABEL[l.color]}${l.opacity < 1 ? ` · ${Math.round(l.opacity * 100)} % deckend` : ''}`))),
          h('button', { type: 'button', class: 'icon-btn', 'aria-pressed': String(l.visible), 'data-key': `vis-${l.id}`, title: l.visible ? 'Ausblenden' : 'Einblenden', 'aria-label': `${KIND_LABEL[l.kind]} ${l.visible ? 'ausblenden' : 'einblenden'}`, onClick: () => update({ visible: !l.visible }) }, icon(l.visible ? 'eye' : 'eyeOff', 18)),
          h('button', { type: 'button', class: 'icon-btn', 'data-key': `del-${l.id}`, title: 'Ebene entfernen', 'aria-label': `${KIND_LABEL[l.kind]} entfernen`, disabled: p.layers.length <= 1, onClick: () => p.setLayers(p.layers.filter((x) => x.id !== l.id)) }, icon('trash', 18))));
      if (open) {
        const ed = h('div', { class: 'layer-editor' });
        const colors = colorsFor(cls, l.kind);
        ed.append(h('label', { class: 'field' }, h('span', {}, 'Farbe'), this.seg(`lc-${l.id}`, 'Farbe', colors, l.color, COLOR_LABEL, (c) => update({ color: c }), COLOR_HINT)));
        if (l.color === 'uniform') {
          const ci = h('input', { type: 'color', value: l.uniformColor, 'aria-label': 'Farbe wählen', 'data-key': `uc-${l.id}` });
          ci.addEventListener('change', () => update({ uniformColor: ci.value }));
          ed.append(h('label', { class: 'field' }, h('span', {}, 'Farbton'), ci));
        }
        const op = h('input', { type: 'range', min: 0.1, max: 1, step: 0.05, value: String(l.opacity), 'aria-label': 'Deckkraft', 'data-key': `op-${l.id}` });
        op.addEventListener('change', () => update({ opacity: Number(op.value) }));
        ed.append(h('label', { class: 'field' }, h('span', {}, 'Deckkraft'), op));
        if (cls !== 'small' && (l.kind === 'model' || l.kind === 'surface' || l.kind === 'hyperball')) {
          ed.append(h('label', { class: 'field' }, h('span', {}, 'Zeigt'), this.seg(`sc-${l.id}`, 'Atome', ['all', 'polymer', 'ligands'] as const, l.scope, SCOPE_LABEL, (s) => update({ scope: s }))));
        }
        if (l.kind === 'surface') {
          ed.append(h('label', { class: 'field' }, h('span', {}, 'Art'), this.seg(`st-${l.id}`, 'Oberflächenart', ['ms', 'sas', 'vws'] as const, l.surfaceType, SURFACE_LABEL, (s) => update({ surfaceType: s }),
            { ms: 'Fläche, die eine Wasserkugel (1,4 Å) gerade berührt', sas: 'Fläche, die der Mittelpunkt der Wasserkugel abfährt', vws: 'Hülle der Van-der-Waals-Kugeln' })));
        }
        ed.append(h('p', { class: 'hint' }, KIND_HINT[l.kind]));
        row.append(ed);
      }
      list.append(row);
    }
    body.append(list);
    const addBtn = this.btn('add-layer', 'plus', 'Ebene hinzufügen', () => { this.addingLayer = !this.addingLayer; this.queueRender(); }, { pressed: this.addingLayer });
    body.append(addBtn);
    if (this.addingLayer) {
      body.append(h('div', { class: 'kind-grid' }, ...kindsFor(cls).map((k: LayerKind) => h('button', {
        type: 'button', class: 'kind', 'data-key': `add-${k}`, title: KIND_HINT[k],
        onClick: () => {
          const nl = layer(k, { color: colorsFor(cls, k)[0], ...(k === 'surface' && cls !== 'small' ? { scope: 'polymer' as const, color: 'chain' as const } : {}) });
          p.setLayers([...p.layers, nl]);
          this.addingLayer = false; this.expandedLayer = nl.id; this.queueRender();
        },
      }, preview(KIND_PREVIEW[k], 56), h('span', {}, KIND_LABEL[k])))));
    }
  }

  private renderTransformTab(body: HTMLElement, p: Pane): void {
    if (p.assemblyLocked) {
      body.append(h('p', { class: 'status-chip warn' }, 'Gesperrt in der biologischen Einheit'),
        h('p', { class: 'hint' }, 'Die biologische Einheit zeigt mehrere Kopien derselben Atome. Drehen und Spiegeln wirken bisher nur auf die asymmetrische Einheit und würden die Kopien gegeneinander verschieben. Zum Bewegen unter „Ansicht“ die asymmetrische Einheit wählen.'));
      return;
    }
    const t = p.transforms!;
    const status = !t.canUndo ? 'Originallage' : t.mirrored ? 'Spiegelbild des Originals' : 'Gedreht';
    body.append(
      h('p', { class: 'hint' }, 'Hier wird das Molekül selbst bewegt: Die Atome erhalten neue Koordinaten. Das Drehen mit Maus oder Finger ändert dagegen nur die Blickrichtung.'),
      h('p', { class: `status-chip ${t.mirrored ? 'warn' : t.canUndo ? 'accent' : ''}` }, status));
    const step = (d: number) => `${d}°`;
    body.append(h('label', { class: 'field' }, h('span', {}, 'Drehwinkel'), this.seg('step', 'Drehwinkel', ['15', '45', '90', '180'] as const, String(this.rotateStep) as '15', { 15: step(15), 45: step(45), 90: step(90), 180: step(180) } as Record<string, string>, (v) => { this.rotateStep = Number(v); this.queueRender(); })));
    const rot = h('div', { class: 'axis-grid' });
    for (const axis of ['x', 'y', 'z'] as const) {
      rot.append(h('span', { class: `axis-name axis-${axis}` }, `${axis.toUpperCase()}-Achse`),
        this.btn(`rot-${axis}-neg`, 'rotate3d', `−${this.rotateStep}°`, () => this.transform({ kind: 'rotate', axis, degrees: -this.rotateStep }), { title: `Um die ${axis.toUpperCase()}-Achse im Uhrzeigersinn drehen` }),
        this.btn(`rot-${axis}-pos`, 'rotate3d', `+${this.rotateStep}°`, () => this.transform({ kind: 'rotate', axis, degrees: this.rotateStep }), { title: `Um die ${axis.toUpperCase()}-Achse gegen den Uhrzeigersinn drehen` }));
    }
    body.append(h('h3', {}, 'Drehen'), rot);
    body.append(h('h3', {}, 'Spiegeln'), h('div', { class: 'mirror-grid' },
      this.btn('mir-xy', 'mirrorH', 'an XY-Ebene', () => this.transform({ kind: 'mirror', plane: 'xy' }), { title: 'Spiegelung an der XY-Ebene durch die Molekülmitte: Die z-Abstände zur Mitte wechseln das Vorzeichen' }),
      this.btn('mir-xz', 'mirrorH', 'an XZ-Ebene', () => this.transform({ kind: 'mirror', plane: 'xz' }), { title: 'Spiegelung an der XZ-Ebene durch die Molekülmitte: Die y-Abstände zur Mitte wechseln das Vorzeichen' }),
      this.btn('mir-yz', 'mirrorH', 'an YZ-Ebene', () => this.transform({ kind: 'mirror', plane: 'yz' }), { title: 'Spiegelung an der YZ-Ebene durch die Molekülmitte: Die x-Abstände zur Mitte wechseln das Vorzeichen' })),
      h('p', { class: 'hint' }, 'Gedreht und gespiegelt wird um die Molekülmitte; die Ebenen liegen parallel zu den Koordinatenachsen der Datei („Koordinatenachsen zeigen“). Eine Spiegelung macht aus einem chiralen Molekül sein Enantiomer, z. B. aus L-Milchsäure D-Milchsäure.'));
    body.append(h('div', { class: 'row' },
      this.btn('undo', 'undo', 'Rückgängig', () => p.undoTransform(), { disabled: !t.canUndo, title: 'Letzte Bewegung zurücknehmen (Strg+Z)' }),
      this.btn('restore', 'reset', 'Originallage', () => p.resetTransforms(), { disabled: !t.canUndo, title: 'Alle Bewegungen zurücknehmen' })));
    body.append(h('label', { class: 'switch' }, (() => {
      const cb = h('input', { type: 'checkbox', 'data-key': 'axes' });
      cb.checked = p.options.showAxes;
      cb.addEventListener('change', () => p.setOptions({ showAxes: cb.checked }));
      return cb;
    })(), h('span', {}, 'Koordinatenachsen zeigen')));
    if (t.operations.length) body.append(h('h3', {}, 'Bisher'), h('ol', { class: 'history' }, ...t.operations.map((op) => h('li', {}, describeOp(op)))));
  }

  private transform(op: TransformOp): void {
    this.pane().applyTransform(op);
  }

  private renderViewTab(body: HTMLElement, p: Pane): void {
    const m = p.molecule!;
    if (this.split) body.append(h('h3', {}, `Nur Ansicht ${p.id}`));
    const views: Array<[StandardView, string]> = [['front', 'Vorne'], ['back', 'Hinten'], ['top', 'Oben'], ['bottom', 'Unten'], ['left', 'Links'], ['right', 'Rechts']];
    body.append(h('h3', {}, 'Standardansichten'), h('div', { class: 'view-grid' }, ...views.map(([v, label]) => this.btn(`sv-${v}`, null, label, () => p.standardView(v), { title: `Blick von ${label.toLowerCase()} auf die Koordinatenachsen der Datei` }))));
    if (m.kind === 'small' && m.aromaticRings.length) {
      body.append(h('label', { class: 'field' }, h('span', {}, 'Aromaten'), this.seg('arom', 'Aromatische Bindungen', ['ring', 'kekule'] as const, p.options.aromaticStyle, { ring: 'Delokalisiert', kekule: 'Grenzformel' }, (v) => { for (const q of this.displayTargets()) q.setOptions({ aromaticStyle: v }); },
        { ring: 'Ring mit Kreis: delokalisierte Elektronen', kekule: 'Abwechselnd Einfach- und Doppelbindungen (eine mesomere Grenzformel)' })));
    }
    if (m.macro?.assemblyDiffers) {
      body.append(h('label', { class: 'field' }, h('span', {}, 'Einheit'), this.seg('asm', 'Einheit', ['AU', 'BU1'] as const, p.options.assembly, { AU: 'Asymmetrische Einheit', BU1: 'Biologische Einheit' }, (v) => this.setAssembly(p, v),
        { AU: 'Koordinaten genau wie in der Datei', BU1: 'Funktionsfähiger Komplex nach Angabe der Datei' })));
    }
    body.append(h('h3', {}, 'Bild speichern'),
      h('label', { class: 'field' }, h('span', {}, 'Größe'), this.seg('scale', 'Bildgröße', ['1', '2', '4'] as const, String(this.exportScale) as '1', { 1: 'Bildschirm', 2: 'Doppelt', 4: 'Vierfach' } as Record<string, string>, (v) => { this.exportScale = Number(v); this.queueRender(); })),
      h('label', { class: 'switch' }, (() => { const cb = h('input', { type: 'checkbox', 'data-key': 'transparent' }); cb.checked = this.exportTransparent; cb.addEventListener('change', () => { this.exportTransparent = cb.checked; }); return cb; })(), h('span', {}, 'Durchsichtiger Hintergrund')),
      this.btn('export', 'image', `PNG speichern${this.split ? ` (Ansicht ${p.id})` : ''}`, () => void this.exportImage()));
    // Bewusst global: Ein Vergleich zweier Ansichten braucht dieselbe Projektion und Qualität
    body.append(h('h3', {}, this.split ? 'Für beide Ansichten' : 'Darstellung'),
      h('label', { class: 'field' }, h('span', {}, 'Projektion'), this.seg('proj', 'Projektion', ['perspective', 'orthographic'] as const, this.projection, { perspective: 'Perspektivisch', orthographic: 'Orthografisch' }, (v) => this.setProjection(v),
        { perspective: 'Natürlicher Tiefeneindruck', orthographic: 'Parallelprojektion ohne Verzerrung, gut zum Vergleichen von Längen' })),
      h('label', { class: 'field' }, h('span', {}, 'Qualität'), this.seg('quality', 'Qualität', ['standard', 'presentation'] as const, this.quality, { standard: 'Standard', presentation: 'Präsentation' }, (v) => this.setQuality(v),
        { standard: 'Flüssig auf Tablets', presentation: 'Feinere Oberflächen und volle Bildschirmauflösung, braucht mehr Rechenleistung' })));
    if (this.split) body.append(h('p', { class: 'hint' }, 'Projektion, Qualität und Hell/Dunkel gelten immer für beide Ansichten, damit der Vergleich gleich aussieht.'));
  }

  /** Einheit wechseln. Die biologische Einheit wird in Originallage gezeigt (Strukturbewegung dort gesperrt). */
  private setAssembly(p: Pane, v: 'AU' | 'BU1'): void {
    if (v === 'BU1' && p.transforms?.canUndo) {
      p.resetTransforms();
      this.toast('Für die biologische Einheit wird die Originallage verwendet; Drehen und Spiegeln wurden zurückgenommen.', 'warn');
    }
    p.setOptions({ assembly: v });
  }

  private renderInfoTab(body: HTMLElement, p: Pane): void {
    const m = p.molecule!;
    const rows: Array<[string, Node | string]> = [];
    if (p.source?.kind === 'catalog') {
      const e = p.source.entry;
      rows.push(['Name', e.name]);
      if (e.formula) rows.push(['Formel', formulaNode(e.formula)]);
      rows.push(['Bereich', CATEGORY_LABEL[e.category]], ['Hinweis', e.note], ['Koordinaten', e.coordinates], ['Datenbank', e.reference], ['Lizenz', e.license]);
      if (e.stereo) rows.push(['Stereochemie', e.stereo]);
      if (e.assembly) rows.push(['Einheit', e.assembly]);
    } else if (p.source?.kind === 'file') {
      rows.push(['Datei', p.source.fileName], ['Format', FORMAT_LABEL[m.format]], ['Titel', m.name || '–'], ['Verarbeitung', 'Nur in diesem Browser; nichts wurde hochgeladen.']);
    }
    if (m.kind === 'small') {
      rows.push(['Atome', String(m.atoms.length)], ['Bindungen', `${m.bonds.length} (davon ${m.bonds.filter((b) => b.order === 2 && !b.aromatic).length} Doppel-, ${m.bonds.filter((b) => b.order === 3).length} Dreifachbindungen${m.aromaticRings.length ? `, ${m.aromaticRings.length} aromatische${m.aromaticRings.length > 1 ? '' : 'r'} Ring${m.aromaticRings.length > 1 ? 'e' : ''}` : ''})`]);
    } else if (m.macro) {
      const mc = m.macro;
      rows.push(['Atome', mc.atomCount.toLocaleString('de-DE')], ['Ketten', mc.chains.join(', ')], ['Bausteine', mc.residueCount.toLocaleString('de-DE')]);
      if (mc.hetGroups.length) rows.push(['Liganden', mc.hetGroups.join(', ')]);
      rows.push(['Wasserstoff', mc.hasHydrogens ? 'in der Datei enthalten' : 'nicht enthalten (Röntgenstruktur)']);
      rows.push(['Biologische Einheit', mc.assemblyCount === 0 ? 'nicht angegeben' : mc.assemblyDiffers ? 'weicht von der asymmetrischen Einheit ab (unter „Ansicht“ umschaltbar; dort ohne Messen und Bewegen)' : 'entspricht der asymmetrischen Einheit']);
    }
    rows.push(['Radien', 'Kalottenmodell mit Van-der-Waals-Radien nach Bondi (H: 110 pm)']);
    body.append(h('dl', { class: 'info' }, ...rows.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])));
    if (m.warnings.length) body.append(h('h3', {}, 'Hinweise zur Datei'), h('ul', { class: 'warnings' }, ...m.warnings.map((w) => h('li', {}, w))));
    const st = p.view.stats();
    body.append(h('p', { class: 'tech' }, 'Lizenzen der verwendeten Bibliotheken und Daten: ', h('a', { href: 'LIZENZEN.txt', target: '_blank', rel: 'noopener' }, 'LIZENZEN.txt')));
    body.append(h('p', { class: 'tech' }, `NGL ${'2.5.0'} · WebGL ${st.webgl2 ? '2' : '1'} · Pixeldichte ${st.pixelRatio} · ${st.representations} Darstellungen · Version ${__APP_VERSION__}`));
  }

  // ---------------------------------------------------------------- Dialoge

  private returnFocusTo: HTMLElement | null = null;
  private restoreFocusOnClose(d: HTMLDialogElement): void {
    d.addEventListener('close', () => {
      const el = this.returnFocusTo;
      this.returnFocusTo = null;
      if (el && el.isConnected) el.focus({ preventScroll: true });
      else this.root.querySelector<HTMLElement>('[data-key="catalog"]')?.focus({ preventScroll: true });
    });
  }

  private openCatalog(): void {
    this.catalogTarget = this.active;
    this.returnFocusTo = document.activeElement as HTMLElement | null;
    if (!this.catalogDialog) {
      this.catalogDialog = h('dialog', { class: 'catalog', 'aria-label': 'Molekül auswählen' });
      this.catalogDialog.addEventListener('click', (e) => { if (e.target === this.catalogDialog) this.catalogDialog!.close(); });
      this.restoreFocusOnClose(this.catalogDialog);
      this.root.append(this.catalogDialog);
    }
    this.renderCatalog('');
    this.catalogDialog.showModal();
    this.catalogDialog.querySelector<HTMLInputElement>('input[type=search]')?.focus();
  }

  private renderCatalog(query: string): void {
    const d = this.catalogDialog!;
    clear(d);
    const search = h('input', { type: 'search', placeholder: 'Suchen: Name, Formel oder PDB-Kennung', 'aria-label': 'Molekül suchen', value: query });
    const grid = h('div', { class: 'catalog-grid' });
    const fill = () => {
      clear(grid);
      const items = searchCatalog(search.value).filter((e) => this.catalogCategory === 'alle' || e.category === this.catalogCategory);
      if (!items.length) grid.append(h('p', { class: 'hint' }, 'Nichts gefunden.'));
      for (const e of items) {
        grid.append(h('button', { type: 'button', class: 'mol-card', title: e.note, onClick: () => { d.close(); void this.loadEntry(e, this.catalogTarget); } },
          h('span', { class: 'mol-card-name' }, e.name),
          e.formula ? formulaNode(e.formula) : h('span', { class: 'ref' }, e.reference),
          h('span', { class: `tag tag-${e.category}` }, CATEGORY_LABEL[e.category])));
      }
    };
    search.addEventListener('input', fill);
    const cats: Array<CatalogCategory | 'alle'> = ['alle', 'anorganisch', 'organisch', 'stereochemie', 'biochemie', 'makromolekuele'];
    const catNames = { alle: 'Alle', ...CATEGORY_LABEL } as Record<CatalogCategory | 'alle', string>;
    d.append(
      h('div', { class: 'catalog-head' }, h('h2', {}, 'Molekül auswählen'),
        this.split ? this.seg('target', 'Laden in', ['A', 'B'] as const, this.catalogTarget, { A: 'In Ansicht A', B: 'In Ansicht B' }, (v) => { this.catalogTarget = v; this.active = v; this.renderCatalog(search.value); this.queueRender(); }) : null,
        h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Schließen', onClick: () => d.close() }, icon('close'))),
      h('div', { class: 'catalog-tools' }, h('label', { class: 'search' }, icon('search', 18), search),
        this.btn('cat-open', 'open', 'Eigene Datei öffnen …', () => { d.close(); this.fileInput.click(); }, { title: 'SDF, MOL, MOL2, XYZ, PDB oder mmCIF; auch per Drag-and-drop' })),
      this.seg('cat', 'Bereich', cats, this.catalogCategory, catNames, (v) => { this.catalogCategory = v; this.renderCatalog(search.value); }),
      grid,
      h('p', { class: 'hint small' }, `${CATALOG.length} Strukturen. Herkunft und Lizenz unter „Werkzeuge → Info“. Eigene Dateien werden nur in diesem Browser geöffnet.`));
    fill();
  }

  private openHelp(): void {
    this.returnFocusTo = document.activeElement as HTMLElement | null;
    if (!this.helpDialog) {
      const key = (k: string, t: string) => h('li', {}, h('kbd', {}, k), ' ', t);
      this.helpDialog = h('dialog', { class: 'help', 'aria-label': 'Bedienhilfe' },
        h('div', { class: 'catalog-head' }, h('h2', {}, 'So geht’s'), h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Schließen', onClick: () => this.helpDialog!.close() }, icon('close'))),
        h('div', { class: 'help-cols' },
          h('section', {}, h('h3', {}, 'Mit dem Finger'), h('ul', {},
            h('li', {}, 'Mit einem Finger ziehen: Molekül drehen'),
            h('li', {}, 'Mit zwei Fingern auseinander- oder zusammenziehen: vergrößern'),
            h('li', {}, 'Mit zwei Fingern verschieben: Molekül verschieben'),
            h('li', {}, 'Atom antippen: auswählen (bis zu drei für Abstand und Winkel)'))),
          h('section', {}, h('h3', {}, 'Mit der Maus'), h('ul', {},
            h('li', {}, 'Linke Taste ziehen: drehen'),
            h('li', {}, 'Rechte Taste ziehen: verschieben'),
            h('li', {}, 'Mausrad: vergrößern'),
            h('li', {}, 'Atom anklicken: auswählen'))),
          h('section', {}, h('h3', {}, 'Tasten'), h('ul', { class: 'keys' },
            key('1 2 3', 'Stab-, Kugel-Stab-, Kalottenmodell'), key('H', 'Wasserstoff ein/aus'), key('D', 'automatisch drehen'),
            key('C', 'zentrieren'), key('R', 'Ansicht zurücksetzen'), key('S', 'Vergleichen ein/aus'), key('P', 'Präsentation'),
            key('O', 'Molekül auswählen'), key('W', 'Werkzeuge'), key('Strg+Z', 'Bewegung zurücknehmen'), key('Esc', 'schließen')))),
        h('p', { class: 'hint' }, 'Drehen mit Maus oder Finger ändert nur die Blickrichtung. Unter „Werkzeuge → Drehen & Spiegeln“ lässt sich das Molekül selbst drehen und spiegeln. In Auswahlfeldern und Reitern wechseln die Pfeiltasten.'));
      this.restoreFocusOnClose(this.helpDialog);
      this.root.append(this.helpDialog);
    }
    this.helpDialog.showModal();
  }

  /** Für Tests und Diagnose */
  debugState(): Record<string, unknown> {
    return {
      split: this.split, active: this.active, presenting: this.presenting, panes: this.panes.map((p) => ({
        id: p.id, title: p.title, loading: p.loading, blend: p.blend, layers: p.layers.map((l) => l.kind), options: p.options,
        transforms: p.transforms?.operations.length ?? 0, mirrored: p.transforms?.mirrored ?? false, selection: p.selection.map((s) => s.index),
        stats: p.molecule ? p.view.stats() : null,
      })),
    };
  }

  /** Zugriff für automatisierte Browser-Tests (keine Bedienfunktion) */
  get testHooks() {
    return { panes: this.panes, setSplit: (on: boolean) => this.setSplit(on), coupling: this.coupling, setCoupling: (c: Partial<Coupling>) => { this.coupling = { ...this.coupling, ...c }; this.queueRender(); } };
  }

  dispose(): void {
    this.cleanup.splice(0).forEach((off) => off());
    this.resizeObserver.disconnect();
    this.panes.forEach((p) => p.dispose());
    this.panes = [];
  }
}

/** Ladung als hochgestelltes Zeichen: −1 → „−“, +2 → „2+“ */
function chargeText(q: number): string {
  const sign = q > 0 ? '+' : '−';
  return Math.abs(q) === 1 ? sign : `${Math.abs(q)}${sign}`;
}

function findElementName(symbol: string): string {
  return element(symbol)?.nameDe ?? '';
}
