/** Einheitliche Symbole aus Lucide (ISC-Lizenz), lokal gebündelt. */
import {
  createElement, Atom, FolderOpen, Columns2, Square, Presentation, Sun, Moon, SlidersHorizontal, RotateCcw, Crosshair,
  Camera, Undo2, FlipHorizontal2, FlipVertical2, Layers, Eye, EyeOff, Trash2, Plus, X, Info, Move3d, Link, Unlink,
  Maximize, Minimize, Search, CircleHelp, Rotate3d, Orbit, Axis3d, ImageDown, Ruler, Box, ChevronDown, TriangleAlert, RefreshCw, Pointer,
  type IconNode,
} from 'lucide';

const ICONS = {
  atom: Atom, open: FolderOpen, split: Columns2, single: Square, presentation: Presentation, sun: Sun, moon: Moon,
  tools: SlidersHorizontal, reset: RotateCcw, center: Crosshair, camera: Camera, undo: Undo2, mirrorH: FlipHorizontal2,
  mirrorV: FlipVertical2, layers: Layers, eye: Eye, eyeOff: EyeOff, trash: Trash2, plus: Plus, close: X, info: Info,
  move3d: Move3d, link: Link, unlink: Unlink, maximize: Maximize, minimize: Minimize, search: Search, help: CircleHelp,
  rotate3d: Rotate3d, spin: Orbit, axes: Axis3d, image: ImageDown, ruler: Ruler, box: Box, chevron: ChevronDown,
  warning: TriangleAlert, reload: RefreshCw, hand: Pointer,
} satisfies Record<string, IconNode>;

export type IconName = keyof typeof ICONS;

export function icon(name: IconName, size = 20): SVGElement {
  const el = createElement(ICONS[name], { width: size, height: size, 'stroke-width': 1.9, 'aria-hidden': 'true' } as never);
  el.classList.add('icon');
  return el;
}
