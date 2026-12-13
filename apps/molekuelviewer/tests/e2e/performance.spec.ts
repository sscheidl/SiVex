import { expect, test, type Page } from '@playwright/test';
import { heapMB, loadCatalog, openApp, waitIdle } from './helpers';

/**
 * Messungen statt harter Grenzwerte: Die Testumgebung rendert mit SwiftShader (Software-WebGL
 * auf der CPU). Absolute Bildraten sind daher deutlich niedriger als auf einer echten GPU und
 * nicht auf iPads übertragbar; die Werte dienen dem Vergleich der Szenarien untereinander.
 * Harte Grenzen gelten nur für die CPU-seitige Arbeit (Modellregler) und für Lecks.
 */
async function fps(page: Page, ms = 3000): Promise<number> {
  return page.evaluate((dur) => new Promise<number>((resolve) => {
    let n = 0; const t0 = performance.now();
    const tick = () => { n++; if (performance.now() - t0 < dur) requestAnimationFrame(tick); else resolve((n * 1000) / (performance.now() - t0)); };
    requestAnimationFrame(tick);
  }), ms);
}

const note = (d: string) => test.info().annotations.push({ type: 'messwert', description: d });

test.describe('Rendering-Leistung (Software-WebGL)', () => {
  test.setTimeout(300_000);

  test('kleines Molekül drehen und Modellüberblendung', async ({ page }) => {
    await openApp(page, '?molekuel=coffein');
    await page.click('[data-key=spin]');
    note(`Coffein, Drehen: ${(await fps(page)).toFixed(1)} Bilder/s`);
    await page.click('[data-key=spin]');
    // Modellregler: CPU-Zeit je Änderung (nur Radien-Puffer, keine Neuberechnung der Geometrie)
    const r = await page.evaluate(async () => {
      const pane = (window as any).sivexViewer.app.testHooks.panes[0];
      const times: number[] = [];
      for (let i = 0; i <= 40; i++) {
        const t0 = performance.now();
        pane.setBlend((i % 41) / 20, true);
        times.push(performance.now() - t0);
        await new Promise((res) => requestAnimationFrame(() => res(null)));
      }
      times.sort((a, b) => a - b);
      return { median: times[20], max: times[40] };
    });
    note(`Modellregler (Coffein): Median ${r.median.toFixed(2)} ms, Maximum ${r.max.toFixed(2)} ms CPU je Änderung`);
    expect(r.median).toBeLessThan(8);
  });

  test('Modellüberblendung bei einem Protein (Kugel-Stab, 4779 Atome)', async ({ page }) => {
    await openApp(page, '?molekuel=haemoglobin');
    await page.click('[data-key=preset-atoms]');
    await page.waitForTimeout(500);
    const r = await page.evaluate(async () => {
      const pane = (window as any).sivexViewer.app.testHooks.panes[0];
      const times: number[] = [], cpu: number[] = [];
      for (let i = 0; i <= 20; i++) {
        const t0 = performance.now();
        pane.setBlend(i / 10, true);
        cpu.push(performance.now() - t0);
        await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(() => res(null))));
        times.push(performance.now() - t0);
      }
      times.sort((a, b) => a - b); cpu.sort((a, b) => a - b);
      return { median: times[10], max: times[20], cpu: cpu[10], cpuMax: cpu[20] };
    });
    note(`Modellregler (Hämoglobin, alle Atome): CPU Median ${r.cpu.toFixed(1)} ms (max. ${r.cpuMax.toFixed(1)} ms); bis zum übernächsten Software-Bild Median ${r.median.toFixed(1)} ms`);
    expect(r.cpu).toBeLessThan(60);
  });

  test('Protein-Bänder, kombinierte Darstellungen, Oberfläche', async ({ page }) => {
    const t0 = Date.now();
    await openApp(page, '?molekuel=haemoglobin');
    note(`Hämoglobin laden bis Darstellung: ${Date.now() - t0} ms (inkl. Seitenstart)`);
    await page.click('[data-key=spin]');
    note(`Hämoglobin Bänder + Liganden, Drehen: ${(await fps(page)).toFixed(1)} Bilder/s`);
    const t1 = Date.now();
    await page.click('[data-key=preset-surface]');
    await page.waitForFunction(() => {
      let ok = false;
      (window as any).sivexViewer.app.testHooks.panes[0].view.component.eachRepresentation((r: any) => { if (r.repr.type === 'surface' && r.repr.bufferList.length) ok = true; });
      return ok;
    }, null, { timeout: 120_000 });
    note(`Hämoglobin Oberfläche berechnen: ${Date.now() - t1} ms`);
    note(`Hämoglobin Bänder + Oberfläche + Liganden, Drehen: ${(await fps(page)).toFixed(1)} Bilder/s`);
  });

  test('geteilte Ansicht mit zwei Proteinen', async ({ page }) => {
    await openApp(page, '?molekuel=haemoglobin');
    const h0 = await heapMB(page);
    await page.click('[data-key=mode-split]');
    await waitIdle(page);
    await page.locator('.pane[data-pane=B]').click({ position: { x: 40, y: 300 } });
    await loadCatalog(page, 'Lysozym');
    await page.click('[data-key=spin]');
    note(`Split Hämoglobin + Lysozym, gekoppelt drehend: ${(await fps(page)).toFixed(1)} Bilder/s`);
    note(`Heap: einzeln ${h0.toFixed(1)} MB, geteilt ${(await heapMB(page)).toFixed(1)} MB`);
  });
});
