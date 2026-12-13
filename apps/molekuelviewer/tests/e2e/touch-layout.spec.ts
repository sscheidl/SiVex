import { expect, test, type Page } from '@playwright/test';
import { camera, openApp, state, waitIdle } from './helpers';

/** Echte Touch-Ereignisse über das Chrome DevTools Protocol (keine Mausnachbildung). */
async function touch(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type: string, points: Array<[number, number]>) => cdp.send('Input.dispatchTouchEvent', { type: type as any, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
  return {
    async drag(from: [number, number], to: [number, number], steps = 10) {
      await send('touchStart', [from]);
      for (let i = 1; i <= steps; i++) await send('touchMove', [[from[0] + ((to[0] - from[0]) * i) / steps, from[1] + ((to[1] - from[1]) * i) / steps]]);
      await send('touchEnd', []);
    },
    async pinch(center: [number, number], d0: number, d1: number, steps = 10) {
      const pts = (d: number): Array<[number, number]> => [[center[0] - d / 2, center[1]], [center[0] + d / 2, center[1]]];
      await send('touchStart', pts(d0));
      for (let i = 1; i <= steps; i++) await send('touchMove', pts(d0 + ((d1 - d0) * i) / steps));
      await send('touchEnd', []);
    },
    async tap(p: [number, number]) { await send('touchStart', [p]); await send('touchEnd', []); },
  };
}

test.describe('Touch und Layout (iPad-Querformat, Chromium-Emulation)', () => {
  test('Touch: Ziehen dreht, Spreizen zoomt, Antippen wählt ein Atom', async ({ page }, info) => {
    test.skip(!info.project.use.hasTouch, 'nur im Touch-Projekt');
    await openApp(page, '?molekuel=benzol');
    const t = await touch(page);
    const vp = page.viewportSize()!;
    const c0 = await camera(page);
    await t.drag([vp.width / 2 - 150, vp.height / 2 - 120], [vp.width / 2 + 50, vp.height / 2 - 100]);
    const c1 = await camera(page);
    expect(c1.rotation).not.toEqual(c0.rotation);
    await t.pinch([vp.width / 2, vp.height / 2], 80, 300);
    const c2 = await camera(page);
    expect(Math.abs(c2.distance - c1.distance)).toBeGreaterThan(0.5);
    // Antippen eines Atoms (nach dem Zoom ggf. außerhalb des Bildes, daher zurücksetzen):
    // Bildschirmposition aus NGL ermitteln. NGL 2.5.0 selbst meldet Antippen nicht als Klick;
    // die Auswahl kommt aus der Tipp-Erkennung des Adapters.
    await page.click('[data-key=reset]');
    // Ein Atom wählen, das an seiner Bildschirmposition auch wirklich vorne liegt (nicht verdeckt)
    const target = await page.evaluate(() => {
      const v = (window as any).sivexViewer.app.testHooks.panes[0].view;
      const s = v.component.structure;
      const r = v.container.getBoundingClientRect();
      for (let i = 0; i < s.atomStore.count; i++) {
        const p = v.stage.viewerControls.getPositionOnCanvas(s.getAtomProxy(i).positionToVector3());
        if (v.stage.pickingControls.pick(p.x, p.y)?.atom?.index === i) return { i, x: r.left + p.x, y: r.top + (r.height - p.y) }; // NGL zählt y von unten
      }
      return null;
    });
    expect(target).not.toBeNull();
    await page.waitForTimeout(600); // Nach dem Zurücksetzen ruhen lassen (NGL rendert dann ein geglättetes Standbild)
    await t.tap([target!.x, target!.y]);
    await expect(page.locator('.selection-card')).toBeVisible();
    expect((await state(page)).panes[0].selection).toEqual([target!.i]);
  });

  test('alle Bedienelemente erreichbar, nicht überlappend, Touch-Ziele ≥ 44 px', async ({ page }) => {
    await openApp(page, '?molekuel=haemoglobin');
    for (const sel of ['.topbar', '.dock']) await expect(page.locator(sel)).toBeVisible();
    const boxes = async (sel: string) => (await page.locator(sel).all()).map(async (l) => ({ sel, box: await l.boundingBox(), text: (await l.textContent())?.trim() }));
    await page.click('[data-key=mode-split]');
    await waitIdle(page);
    const btns = await Promise.all(await boxes('.dock button, .topbar button'));
    const vp = page.viewportSize()!;
    for (const b of btns) {
      expect(b.box, b.text).not.toBeNull();
      expect(b.box!.x).toBeGreaterThanOrEqual(0);
      expect(b.box!.x + b.box!.width).toBeLessThanOrEqual(vp.width + 0.5);
      expect(b.box!.y + b.box!.height).toBeLessThanOrEqual(vp.height + 0.5);
      expect(Math.min(b.box!.width, b.box!.height), b.text).toBeGreaterThanOrEqual(44);
    }
    // Werkzeugbereich: alle Schaltflächen ebenfalls ≥ 44 px
    await page.click('[data-key=tools]');
    for (const tab of ['layers', 'transform', 'view', 'info']) {
      await page.click(`[data-key=tab-${tab}]`);
      await page.waitForTimeout(100);
      const sizes = await page.locator('.tools button').evaluateAll((els) => els.filter((e) => (e as HTMLElement).offsetParent)
        .map((e) => { const r = e.getBoundingClientRect(); return { name: e.textContent?.trim() || e.getAttribute('aria-label'), min: Math.min(r.width, r.height) }; }));
      expect(sizes.length).toBeGreaterThan(2);
      for (const x of sizes) expect(x.min, `${tab}: ${x.name}`).toBeGreaterThanOrEqual(44);
    }
    await page.click('[data-key=panel-close]');
    await page.click('[data-key=mode-single]');
    const top = (await page.locator('.topbar .bar-group').first().boundingBox())!;
    const dock = (await page.locator('.dock').boundingBox())!;
    expect(top.y + top.height).toBeLessThan(dock.y);
    // Anteil der 3D-Fläche, die nicht von Leisten verdeckt ist
    const covered = (top.width * top.height + dock.width * dock.height + (await page.locator('.topbar .bar-group').last().boundingBox())!.width * 54) / (vp.width * vp.height);
    test.info().annotations.push({ type: 'messwert', description: `Leisten verdecken ${(covered * 100).toFixed(1)} % der Fläche (${vp.width}×${vp.height})` });
    expect(covered).toBeLessThan(0.25);
    await page.screenshot({ path: test.info().outputPath('layout.png') });
  });

  test('Werkzeuge und Katalog passen auf den Bildschirm; geteilte Ansicht nutzbar', async ({ page }) => {
    await openApp(page, '?molekuel=l-milchsaeure');
    await page.click('[data-key=tools]');
    for (const tab of ['layers', 'transform', 'view', 'info']) {
      await page.click(`[data-key=tab-${tab}]`);
      const b = (await page.locator('.tools').boundingBox())!;
      expect(b.y + b.height).toBeLessThanOrEqual(page.viewportSize()!.height);
    }
    await page.click('[data-key=panel-close]');
    await page.click('.mol-chip');
    const d = (await page.locator('dialog.catalog').boundingBox())!;
    expect(d.height).toBeLessThanOrEqual(page.viewportSize()!.height);
    await page.keyboard.press('Escape');
    await page.click('[data-key=mode-split]');
    await waitIdle(page);
    await page.screenshot({ path: test.info().outputPath('split.png') });
    const panes = await page.locator('.pane').all();
    expect(panes.length).toBe(2);
    for (const p of panes) { const b = (await p.boundingBox())!; expect(b.width).toBeGreaterThan(300); }
  });

  test('Tastaturbedienung: Tab erreicht Bedienelemente, Tastenkürzel wirken', async ({ page }) => {
    await openApp(page, '?molekuel=benzol');
    // Erstes Tab vom Seitenanfang erreicht die Molekülauswahl
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement?.className)).toContain('mol-chip');
    await page.evaluate(() => (document.activeElement as HTMLElement)?.blur());
    await page.keyboard.press('3');
    expect((await state(page)).panes[0].blend).toBe(2);
    await page.keyboard.press('1');
    expect((await state(page)).panes[0].blend).toBe(0);
    await page.keyboard.press('w');
    await expect(page.locator('.tools')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.tools')).toBeHidden();
    // Fokus kehrt nach dem Schließen zur Werkzeug-Schaltfläche zurück
    expect(await page.evaluate(() => (document.activeElement as HTMLElement)?.dataset.key)).toBe('tools');
    await page.locator('.mol-chip').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('dialog.catalog')).toBeVisible();
    // Nach dem Schließen des Katalogs: Fokus wieder auf dem Auslöser
    await page.keyboard.press('Escape');
    await expect(page.locator('dialog.catalog')).toBeHidden();
    expect(await page.evaluate(() => document.activeElement?.className)).toContain('mol-chip');
  });

  test('Pfeiltasten in Auswahlgruppen und Reitern (Radiogruppe/Tablist)', async ({ page }) => {
    await openApp(page, '?molekuel=haemoglobin');
    // Darstellungsform: nur die gewählte ist per Tab erreichbar, Pfeil rechts wählt die nächste
    const tabbable = await page.locator('.presets [role=radio]').evaluateAll((els) => els.map((e) => (e as HTMLElement).tabIndex));
    expect(tabbable.filter((t) => t === 0).length).toBe(1);
    await page.locator('.presets [role=radio][aria-checked=true]').focus();
    const before = await page.locator('.presets [role=radio][aria-checked=true]').getAttribute('data-key');
    await page.keyboard.press('ArrowRight');
    // Das Dock wird im nächsten Bild neu aufgebaut
    await expect(page.locator(`[data-key="${before}"]`)).toHaveAttribute('aria-checked', 'false');
    const after = await page.locator('.presets [role=radio][aria-checked=true]').getAttribute('data-key');
    expect(after).not.toBe(before);
    expect(await page.evaluate(() => (document.activeElement as HTMLElement)?.dataset.key)).toBe(after);
    // Reiter im Werkzeugbereich
    await page.keyboard.press('w');
    await page.locator('[data-key=tab-layers]').focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('[data-key=tab-transform]')).toHaveAttribute('aria-selected', 'true');
    expect(await page.evaluate(() => (document.activeElement as HTMLElement)?.dataset.key)).toBe('tab-transform');
    await page.keyboard.press('End');
    await expect(page.locator('[data-key=tab-info]')).toHaveAttribute('aria-selected', 'true');
    // Pfeiltasten lösen keine globalen Kürzel aus und die Seite scrollt nicht
    expect((await state(page)).panes[0].transforms).toBe(0);
  });

  test('Einstiegshinweis erscheint einmal und lässt sich schließen', async ({ page }) => {
    await openApp(page, '?molekuel=benzol', { showHint: true });
    await expect(page.locator('.first-hint')).toContainText('Ziehen dreht');
    await page.click('[data-key=hint-close]');
    await expect(page.locator('.first-hint')).toHaveCount(0);
    await page.reload();
    await waitIdle(page);
    await expect(page.locator('.first-hint')).toHaveCount(0);
  });

  test('Telefon hochkant (320 × 568): Dock und Kopfleiste vollständig sichtbar, nichts abgeschnitten', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await openApp(page, '?molekuel=ethanol');
    for (const l of await page.locator('.dock button, .topbar button').all()) {
      const b = (await l.boundingBox())!;
      const name = (await l.textContent())?.trim() || await l.getAttribute('aria-label');
      expect(b.x, name!).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width, name!).toBeLessThanOrEqual(320.5);
      expect(b.y + b.height, name!).toBeLessThanOrEqual(568.5);
      expect(Math.min(b.width, b.height), name!).toBeGreaterThanOrEqual(44);
    }
    const dock = (await page.locator('.dock').boundingBox())!;
    const top = (await page.locator('.topbar').boundingBox())!;
    expect(top.y + top.height).toBeLessThan(dock.y);
    // Mindestens 30 % der Höhe bleiben frei für das Molekül
    const free = dock.y - (top.y + top.height);
    test.info().annotations.push({ type: 'messwert', description: `freie Höhe für das Molekül: ${free.toFixed(0)} px von 568 px` });
    expect(free).toBeGreaterThan(0.3 * 568);
    await page.screenshot({ path: test.info().outputPath('telefon-320.png') });
  });
});
