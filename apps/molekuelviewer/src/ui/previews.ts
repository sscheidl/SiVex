/**
 * Kleine Vorschaubilder der Darstellungsformen (eigene SVG-Zeichnungen, keine NGL-Grafiken).
 * Ein verstecktes Sprite mit Verläufen wird einmal eingefügt; Vorschauen verweisen per <use> darauf.
 */
import type { LayerKind } from '../renderer/types';

const SVG_NS = 'http://www.w3.org/2000/svg';

const ball = (cx: number, cy: number, r: number, g: string) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${g})"/>`;
const stick = (x1: number, y1: number, x2: number, y2: number, w: number, c = 'var(--pv-bond)') =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;

const SYMBOLS: Record<LayerKind | 'stick' | 'ballstick' | 'spacefill', string> = {
  stick: stick(8, 28, 20, 12, 5, 'url(#pv-lc)') + stick(20, 12, 34, 26, 5, 'url(#pv-lc)') + stick(34, 26, 48, 12, 5, 'url(#pv-lo)'),
  ballstick: stick(10, 28, 22, 13, 2.6) + stick(22, 13, 34, 26, 2.6) + stick(34, 26, 47, 12, 2.6)
    + ball(10, 28, 4.6, 'pv-h') + ball(22, 13, 6, 'pv-c') + ball(34, 26, 6, 'pv-c') + ball(47, 12, 5.6, 'pv-o'),
  spacefill: ball(12, 26, 8.5, 'pv-h') + ball(23, 17, 11, 'pv-c') + ball(35, 24, 11, 'pv-c') + ball(46, 15, 9.5, 'pv-o'),
  model: '',
  hyperball: `<path d="M10 28 Q16 18 22 13 Q28 20 34 26 Q40 18 47 12" stroke="url(#pv-lc)" stroke-width="3.4" fill="none" stroke-linecap="round"/>`
    + ball(10, 28, 4.8, 'pv-h') + ball(22, 13, 6.4, 'pv-c') + ball(34, 26, 6.4, 'pv-c') + ball(47, 12, 6, 'pv-o'),
  surface: `<path d="M9 22 C8 11 20 6 28 9 C36 4 50 9 48 19 C52 29 41 36 31 33 C22 38 10 33 9 22 Z" fill="url(#pv-surf)" stroke="var(--pv-surf-line)" stroke-width="1"/>`
    + `<g opacity=".35">${stick(16, 24, 26, 16, 2.4)}${stick(26, 16, 36, 25, 2.4)}${stick(36, 25, 44, 17, 2.4)}</g>`,
  cartoon: `<path d="M5 26 C10 8 16 8 20 20 C24 32 30 32 34 20" stroke="var(--pv-helix)" stroke-width="5" fill="none" stroke-linecap="round"/>`
    + `<path d="M36 22 L46 22 L46 17 L53 24 L46 31 L46 26 L36 26 Z" fill="var(--pv-sheet)"/>`,
  ribbon: `<path d="M4 24 C10 8 16 8 21 20 C26 32 32 32 37 20 C42 8 48 8 53 20" stroke="var(--pv-helix)" stroke-width="2.2" fill="none" stroke-linecap="round"/>`,
  backbone: `<polyline points="5,28 14,15 23,25 32,12 41,24 51,14" fill="none" stroke="var(--pv-bond)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`
    + [[5, 28], [14, 15], [23, 25], [32, 12], [41, 24], [51, 14]].map(([x, y]) => ball(x, y, 2.8, 'pv-c')).join(''),
  bases: `<path d="M8 6 C20 14 20 26 8 34" stroke="var(--pv-helix)" stroke-width="3" fill="none"/><path d="M48 6 C36 14 36 26 48 34" stroke="var(--pv-sheet)" stroke-width="3" fill="none"/>`
    + [11, 17, 23, 29].map((y, i) => stick(i % 2 ? 16 : 14, y, i % 2 ? 40 : 42, y, 3, i % 2 ? 'var(--pv-o)' : 'var(--pv-n)')).join(''),
  ligands: `<polygon points="28,6 40,13 40,27 28,34 16,27 16,13" fill="none" stroke="var(--pv-bond)" stroke-width="2.4"/>`
    + [[28, 6], [40, 13], [40, 27], [28, 34], [16, 27], [16, 13]].map(([x, y], i) => ball(x, y, 3.6, i === 0 ? 'pv-n' : 'pv-c')).join('')
    + ball(28, 20, 4.4, 'pv-fe'),
};

const GRADIENT = (id: string, light: string, dark: string) =>
  `<radialGradient id="${id}" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".25" stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></radialGradient>`;

let installed = false;

/** Fügt das Sprite einmalig in das Dokument ein. */
export function installPreviewSprite(): void {
  if (installed) return;
  installed = true;
  const defs = [
    GRADIENT('pv-c', '#8c949e', '#3d434b'), GRADIENT('pv-h', '#ffffff', '#b9c0c8'), GRADIENT('pv-o', '#ff5a4f', '#a3110a'),
    GRADIENT('pv-n', '#5a86ff', '#1a3aa8'), GRADIENT('pv-fe', '#f0a040', '#9a5a10'),
    '<linearGradient id="pv-lc" x1="0" x2="1"><stop offset="0" stop-color="#d9dde2"/><stop offset=".5" stop-color="#7d858f"/><stop offset="1" stop-color="#7d858f"/></linearGradient>',
    '<linearGradient id="pv-lo" x1="0" x2="1"><stop offset="0" stop-color="#7d858f"/><stop offset=".5" stop-color="#7d858f"/><stop offset=".5" stop-color="#e2382f"/><stop offset="1" stop-color="#e2382f"/></linearGradient>',
    '<radialGradient id="pv-surf" cx="40%" cy="30%" r="75%"><stop offset="0" stop-color="#bcd6ff"/><stop offset="1" stop-color="#5d8fd8"/></radialGradient>',
  ].join('');
  const symbols = Object.entries(SYMBOLS).filter(([, v]) => v).map(([k, v]) => `<symbol id="pv-${k}" viewBox="0 0 56 40">${v}</symbol>`).join('');
  const holder = document.createElementNS(SVG_NS, 'svg');
  holder.setAttribute('width', '0'); holder.setAttribute('height', '0'); holder.setAttribute('aria-hidden', 'true');
  holder.style.position = 'absolute';
  // Statischer, eigener Inhalt (keine Nutzereingaben)
  holder.innerHTML = `<defs>${defs}</defs>${symbols}`;
  document.body.prepend(holder);
}

export type PreviewName = Exclude<keyof typeof SYMBOLS, 'model'>;

export function preview(name: PreviewName, width = 56): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 56 40');
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(Math.round((width * 40) / 56)));
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('preview');
  const use = document.createElementNS(SVG_NS, 'use');
  use.setAttribute('href', `#pv-${name}`);
  svg.append(use);
  return svg;
}
