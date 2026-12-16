import './viewer.css';
import { importText } from '../core';
import { fetchMoleculeText } from '../library/local-data';
import { createNglRenderer } from '../renderer/ngl/ngl-renderer';
import type { MoleculeRenderer, RenderOptions } from '../renderer/types';
import { layersFor, profile } from './profile';

const widget = document.querySelector<HTMLElement>('#viewer')!;
const stage = document.querySelector<HTMLElement>('.stage')!;
const canvas = document.querySelector<HTMLElement>('#canvas')!;
const status = document.querySelector<HTMLElement>('#status')!;
const caption = document.querySelector<HTMLElement>('#caption')!;
const reset = document.querySelector<HTMLButtonElement>('#reset')!;
const spin = document.querySelector<HTMLButtonElement>('#spin')!;
const spinState = document.querySelector<HTMLElement>('#spin-state')!;
const mode = document.querySelector<HTMLFieldSetElement>('#mode')!;
const motion = matchMedia('(prefers-reduced-motion: reduce)');

const options: RenderOptions = {
  showHydrogens: false,
  aromaticStyle: 'kekule',
  quality: 'standard',
  theme: 'light',
  backgroundColor: '#f2f2f2',
  projection: 'perspective',
  assembly: profile.assembly,
  showAxes: false,
};

const events = new AbortController();
const { signal } = events;
let renderer: MoleculeRenderer | undefined;
let ready = false;
let inView = false;
let spinning = false;
let spinSelected = profile.spin && !motion.matches;
let spinChanged = false;

function syncSpin(): void {
  spin.setAttribute('aria-checked', String(spinSelected));
  spinState.textContent = spinSelected ? 'An' : 'Aus';
  const shouldSpin = ready && inView && !document.hidden && spinSelected;
  if (shouldSpin === spinning) return;
  spinning = shouldSpin;
  renderer?.setSpin(spinning);
}

const intersection = new IntersectionObserver(([entry]) => {
  inView = entry.isIntersecting && entry.intersectionRatio > 0;
  syncSpin();
}, { threshold: [0, 0.01] });
const resize = new ResizeObserver(() => {
  if (ready && canvas.clientWidth && canvas.clientHeight) renderer?.rebaseHome();
});
const removal = new MutationObserver(() => {
  if (!widget.isConnected || !widget.contains(stage) || !stage.contains(canvas)) stop();
});

function stop(): void {
  ready = false;
  events.abort();
  intersection.disconnect();
  resize.disconnect();
  removal.disconnect();
  renderer?.dispose();
  renderer = undefined;
}

function showError(message: string): void {
  stop();
  canvas.replaceChildren();
  reset.disabled = spin.disabled = mode.disabled = true;
  status.textContent = message;
  status.hidden = false;
}

async function start(): Promise<void> {
  caption.textContent = profile.title;
  document.title = profile.title;
  widget.dataset.profile = profile.id;
  mode.querySelector<HTMLInputElement>(`[value="${profile.initialMode}"]`)!.checked = true;
  syncSpin();

  try {
    renderer = createNglRenderer(canvas, options);
  } catch {
    showError('Die 3D-Ansicht benötigt WebGL. Bitte verwenden Sie einen aktuellen Browser mit aktivierter Hardwarebeschleunigung.');
    return;
  }
  renderer.onContextLost(() => {
    showError('Die 3D-Ansicht wurde unterbrochen. Bitte laden Sie die Seite neu.');
  });
  removal.observe(document.body, { childList: true, subtree: true });

  try {
    const text = await fetchMoleculeText(profile.file);
    if (signal.aborted) return;
    const molecule = importText(profile.file, text);
    if (profile.pdbId && molecule.macro?.idCode !== profile.pdbId) throw new Error('Andere PDB-Struktur');
    await renderer.load(molecule, layersFor(profile.initialMode), 1, options);
  } catch {
    if (!signal.aborted) showError('Die lokale Molekülstruktur konnte nicht geladen werden. Die Datei fehlt oder ist fehlerhaft.');
    return;
  }
  if (signal.aborted) return;

  ready = true;
  status.hidden = true;
  reset.disabled = spin.disabled = mode.disabled = false;
  intersection.observe(stage);
  resize.observe(canvas);
}

reset.addEventListener('click', () => renderer?.resetView(), { signal });
spin.addEventListener('click', () => {
  spinChanged = true;
  spinSelected = !spinSelected;
  syncSpin();
}, { signal });
mode.addEventListener('change', (event) => {
  const choice = event.target as HTMLInputElement;
  if (choice.value === 'cartoon' || choice.value === 'model') renderer?.setLayers(layersFor(choice.value));
}, { signal });
motion.addEventListener('change', () => {
  if (!spinChanged) {
    spinSelected = profile.spin && !motion.matches;
    syncSpin();
  }
}, { signal });
document.addEventListener('visibilitychange', syncSpin, { signal });
window.addEventListener('pagehide', (event) => {
  if (event.persisted) {
    inView = false;
    syncSpin();
    intersection.unobserve(stage);
  } else {
    stop();
  }
}, { signal });
window.addEventListener('pageshow', (event) => {
  if (event.persisted && ready) intersection.observe(stage);
}, { signal });

void start();
