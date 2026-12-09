import { expect, type Page } from '@playwright/test';

export const ORIGIN = 'http://127.0.0.1:4176';

/** Zählt WebGL-Kontexte (erzeugt/verloren), bevor die App startet. */
export const GL_COUNTER = `
  (() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    window.__gl = { created: 0, lost: 0 };
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      const ctx = orig.call(this, type, ...rest);
      if (ctx && /webgl/.test(String(type)) && !this.__sivexCounted) {
        this.__sivexCounted = true;
        window.__gl.created++;
        this.addEventListener('webglcontextlost', () => { window.__gl.lost++; });
      }
      return ctx;
    };
  })();
`;

export interface Tracker { requests: string[]; errors: string[] }

/** Startet die App, sammelt Netzwerkzugriffe und Fehler. */
export async function openApp(page: Page, query = '', opts: { showHint?: boolean } = {}): Promise<Tracker> {
  const t: Tracker = { requests: [], errors: [] };
  page.on('request', (r) => t.requests.push(r.url()));
  page.on('pageerror', (e) => t.errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') t.errors.push(`console: ${m.text()}`); });
  await page.addInitScript(GL_COUNTER);
  // Einstiegshinweis als bereits gesehen markieren (eigener Test in touch-layout.spec.ts)
  if (!opts.showHint) await page.addInitScript(() => { try { localStorage.setItem('sivex-molekuelviewer-hinweis', '1'); } catch { /* */ } });
  await page.goto(withTest(query));
  await waitIdle(page);
  return t;
}

/** Testzugriff (window.sivexViewer) gibt es nur mit ?test=1 */
export function withTest(query: string): string {
  if (query.includes('test=1')) return query;
  return query.includes('?') ? `${query}&test=1` : `${query}?test=1`;
}

export async function waitIdle(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const s = (window as any).sivexViewer?.app?.debugState();
    return s && s.panes.every((p: any) => !p.loading && p.stats && p.stats.atoms > 0);
  }, null, { timeout: 60_000 });
  await page.waitForTimeout(250);
}

export function externalRequests(t: Tracker): string[] {
  return t.requests.filter((u) => !u.startsWith(ORIGIN + '/') && !u.startsWith('blob:') && !u.startsWith('data:'));
}

export async function state(page: Page): Promise<any> {
  return page.evaluate(() => (window as any).sivexViewer.app.debugState());
}

/** Koordinaten aus NGLs Atomspeicher (was tatsächlich gerendert wird). */
export async function nglPositions(page: Page, pane = 0): Promise<number[]> {
  return page.evaluate((i) => {
    const r = (window as any).sivexViewer.app.testHooks.panes[i].view;
    const s = r.component.structure;
    const ap = s.getAtomProxy();
    const out: number[] = [];
    for (let k = 0; k < s.atomStore.count; k++) { ap.index = k; out.push(ap.x, ap.y, ap.z); }
    return out;
  }, pane);
}

export async function corePositions(page: Page, pane = 0): Promise<number[]> {
  return page.evaluate((i) => Array.from((window as any).sivexViewer.app.testHooks.panes[i].transforms.positions() as Float32Array), pane);
}

/** Parameter aller NGL-Darstellungen einer Ansicht. */
export async function reprs(page: Page, pane = 0): Promise<Array<{ type: string; visible: boolean; sele: string; radiusScale?: number; radiusSize?: number; opacity: number; colorScheme: string; atomCount: number; multipleBond?: string }>> {
  return page.evaluate((i) => {
    const r = (window as any).sivexViewer.app.testHooks.panes[i].view;
    const out: any[] = [];
    r.component.eachRepresentation((el: any) => {
      const p = el.repr.getParameters();
      out.push({ type: el.repr.type, visible: el.visible, sele: p.sele, radiusScale: p.radiusScale, radiusSize: p.radiusSize, opacity: p.opacity, colorScheme: p.colorScheme, atomCount: el.repr.structureView?.atomCount ?? -1, multipleBond: p.multipleBond });
    });
    return out;
  }, pane);
}

export async function camera(page: Page, pane = 0): Promise<{ rotation: number[]; position: number[]; distance: number }> {
  return page.evaluate((i) => (window as any).sivexViewer.app.testHooks.panes[i].view.getCamera(), pane);
}

/** Dreht die Kamera einer Ansicht wie eine Mausbewegung (über NGLs Bedienlogik, löst das Änderungssignal aus). */
export async function rotateCamera(page: Page, pane: number, angle = 0.6): Promise<void> {
  await page.evaluate(([i, a]) => {
    const r = (window as any).sivexViewer.app.testHooks.panes[i].view;
    r.stage.viewerControls.spin([0, 1, 0], a);
  }, [pane, angle] as const);
}

export async function loadCatalog(page: Page, name: string): Promise<void> {
  await page.click('.mol-chip');
  await page.fill('dialog.catalog input[type=search]', name);
  await page.locator('dialog.catalog .mol-card', { hasText: name }).first().click();
  await waitIdle(page);
}

export function maxAbsDiff(a: number[], b: number[]): number {
  expect(a.length).toBe(b.length);
  let m = 0;
  for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i]));
  return m;
}

export async function glContexts(page: Page): Promise<{ created: number; lost: number; live: number }> {
  return page.evaluate(() => { const g = (window as any).__gl; return { created: g.created, lost: g.lost, live: g.created - g.lost }; });
}

export async function heapMB(page: Page): Promise<number> {
  return page.evaluate(async () => {
    for (let i = 0; i < 3; i++) { (window as any).gc?.(); await new Promise((r) => setTimeout(r, 50)); }
    return ((performance as any).memory?.usedJSHeapSize ?? 0) / 1048576;
  });
}
