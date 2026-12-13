import { expect, test } from '@playwright/test';
import {
  camera, corePositions, externalRequests, glContexts, heapMB, loadCatalog, maxAbsDiff, nglPositions, openApp, reprs, rotateCamera, state, waitIdle,
} from './helpers';

test.describe('Start, Netzwerk und Hosting', () => {
  test('startet aus einem Unterverzeichnis ohne externe Netzwerkzugriffe und ohne Fehler', async ({ page }) => {
    const t = await openApp(page, '');
    const s = await state(page);
    expect(s.panes[0].title).toBe('Ethanol');
    expect(t.errors).toEqual([]);
    expect(externalRequests(t)).toEqual([]);
    // Alle Anfragen bleiben im Anwendungsordner
    expect(t.requests.filter((u) => u.startsWith('http')).every((u) => u.includes('/schule/chemie/molekuele/'))).toBe(true);
  });

  test('lädt alle Katalogeinträge; Atomzahlen stimmen zwischen Core und NGL überein; keine externen Zugriffe', async ({ page }) => {
    test.setTimeout(600_000);
    const t = await openApp(page, '');
    await page.click('.mol-chip');
    const names = await page.locator('dialog.catalog .mol-card .mol-card-name').allTextContents();
    await page.keyboard.press('Escape');
    expect(names.length).toBe(48);
    for (const name of names) {
      await page.click('.mol-chip');
      await page.locator('dialog.catalog .mol-card', { has: page.locator('.mol-card-name', { hasText: new RegExp(`^${name.replace(/[()]/g, '\\$&')}$`) }) }).first().click();
      await waitIdle(page);
      const s = await state(page);
      expect(s.panes[0].title, name).toBe(name);
      const counts = await page.evaluate(() => {
        const p = (window as any).sivexViewer.app.testHooks.panes[0];
        return { core: p.molecule.kind === 'small' ? p.molecule.atoms.length : p.molecule.macro.atomCount, ngl: p.view.component.structure.atomStore.count };
      });
      expect(counts.ngl, name).toBe(counts.core);
    }
    expect(t.errors).toEqual([]);
    expect(externalRequests(t)).toEqual([]);
  });

  test('läuft im iframe einer fremden Seite desselben Servers', async ({ page }) => {
    await page.route('**/iframe-test.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Kurs</title><iframe id="f" src="/schule/chemie/molekuele/?molekuel=benzol" style="width:1000px;height:700px"></iframe>' }));
    await page.goto('/schule/chemie/iframe-test.html');
    const frame = page.frameLocator('#f');
    await expect(frame.locator('.mol-chip')).toContainText('Benzol', { timeout: 30000 });
  });
});

test.describe('Bedienelemente des Docks', () => {
  test('Modellregler: Stab, Kugel-Stab, Kalotte – nur Radien ändern sich, die Geometrie nie', async ({ page }) => {
    await openApp(page, '?molekuel=alpha-d-glucose');
    const before = await nglPositions(page);
    const sphere = async () => (await reprs(page)).find((r) => r.type === 'spacefill')!;
    const stick = async () => (await reprs(page)).find((r) => r.type === 'licorice')!;
    await page.click('.stop:has-text("Kalotte")');
    expect((await sphere()).radiusScale).toBeCloseTo(1.0, 5);
    expect((await state(page)).panes[0].blend).toBe(2);
    await page.click('.stop:has-text("Stab")');
    expect((await sphere()).radiusScale).toBeCloseTo(0.045, 5); // HIDDEN_SCALE: verdeckt auch Fr (3,48 Å vdW) im Stab
    expect((await stick()).radiusSize).toBeCloseTo(0.17, 5);
    // Zwischenwerte per Regler, mehrfach hin und her
    const slider = page.locator('.blend-slider');
    for (const v of ['0.37', '1.5', '1.99', '0.01', '1']) {
      await slider.fill(v);
      await slider.dispatchEvent('change');
      expect(maxAbsDiff(await nglPositions(page), before)).toBe(0);
    }
    expect((await sphere()).radiusScale).toBeCloseTo(0.28, 5);
    await expect(page.locator('.blend-label')).toHaveText('Kugel-Stab-Modell');
    // Kalotte nutzt die Van-der-Waals-Radien des Cores (radiusType data)
    const radii = await page.evaluate(() => {
      const r = (window as any).sivexViewer.app.testHooks.panes[0].view;
      const ap = r.component.structure.getAtomProxy();
      const out: Record<string, number> = {};
      for (let i = 0; i < r.component.structure.atomStore.count; i++) { ap.index = i; out[ap.element] = r.radiusData[i]; }
      return out;
    });
    expect(radii).toEqual({ C: 1.7, O: 1.52, H: 1.1 });
  });

  test('Mehrfachbindungen werden als Mehrfachbindungen gezeichnet (Ethen, Ethin, CO2)', async ({ page }) => {
    await openApp(page, '?molekuel=ethin');
    const orders = async () => page.evaluate(() => {
      const s = (window as any).sivexViewer.app.testHooks.panes[0].view.component.structure;
      const out: number[] = [];
      s.eachBond((b: any) => out.push(b.bondOrder));
      return out.sort();
    });
    expect(await orders()).toEqual([1, 1, 3]);
    expect((await reprs(page)).find((r) => r.type === 'licorice')!.multipleBond).toBe('symmetric');
    await loadCatalog(page, 'Ethen');
    expect(await orders()).toEqual([1, 1, 1, 1, 2]);
    await loadCatalog(page, 'Kohlenstoffdioxid');
    expect(await orders()).toEqual([2, 2]);
  });

  test('Aromaten: delokalisiert (Kreis) oder als Grenzformel umschaltbar', async ({ page }) => {
    await openApp(page, '?molekuel=benzol');
    const doubles = async () => page.evaluate(() => {
      let n = 0; (window as any).sivexViewer.app.testHooks.panes[0].view.component.structure.eachBond((b: any) => { if (b.bondOrder === 2) n++; });
      return n;
    });
    const ring = async () => page.evaluate(() => !!(window as any).sivexViewer.app.testHooks.panes[0].view.ringShape);
    expect(await doubles()).toBe(0);
    expect(await ring()).toBe(true);
    const before = await nglPositions(page);
    await page.click('[data-key=tools]');
    await page.click('[data-key=tab-view]');
    await page.click('[data-key=arom-kekule]');
    await page.waitForFunction(() => { let n = 0; (window as any).sivexViewer.app.testHooks.panes[0].view.component?.structure.eachBond((b: any) => { if (b.bondOrder === 2) n++; }); return n === 3; });
    expect(await ring()).toBe(false);
    expect(maxAbsDiff(await nglPositions(page), before)).toBeLessThan(1e-4);
  });

  test('H-Atome ein- und ausblenden', async ({ page }) => {
    await openApp(page, '?molekuel=ethanol');
    const atoms = async () => (await reprs(page)).find((r) => r.type === 'spacefill')!.atomCount;
    expect(await atoms()).toBe(9);
    await page.click('[data-key=hydrogens]');
    await expect(page.locator('[data-key=hydrogens]')).toHaveAttribute('aria-pressed', 'false');
    expect(await atoms()).toBe(3);
    await page.keyboard.press('h');
    await expect.poll(atoms).toBe(9);
  });

  test('Drehen, Zentrieren, Zurücksetzen', async ({ page }) => {
    await openApp(page, '?molekuel=coffein');
    const home = await camera(page);
    await page.click('[data-key=spin]');
    await page.waitForTimeout(800);
    const spun = await camera(page);
    expect(spun.rotation).not.toEqual(home.rotation);
    await page.click('[data-key=spin]');
    const stopped = await camera(page);
    await page.waitForTimeout(500);
    expect((await camera(page)).rotation).toEqual(stopped.rotation);
    await page.click('[data-key=reset]');
    const reset = await camera(page);
    // Zurücksetzen stellt auch die Blickrichtung (Startausrichtung nach Hauptachsen) wieder her
    reset.rotation.forEach((v, k) => expect(v).toBeCloseTo(home.rotation[k], 6));
    expect(reset.distance).toBeCloseTo(home.distance, 3);
    reset.position.forEach((v, k) => expect(v).toBeCloseTo(home.position[k], 3));
    // Zentrieren auf ein ausgewähltes Atom verschiebt die Mitte dorthin
    await page.evaluate(() => (window as any).sivexViewer.app.testHooks.panes[0].view.handlePick({ atom: { index: 0, element: 'C', atomname: '', resname: '', resno: 0, chainname: '' }, component: (window as any).sivexViewer.app.testHooks.panes[0].view.component }));
    await page.click('[data-key=sel-center]');
    await page.waitForTimeout(600);
    const centered = await camera(page);
    const p0 = (await nglPositions(page)).slice(0, 3);
    centered.position.forEach((v, k) => expect(v).toBeCloseTo(-p0[k], 1));
  });

  test('Auswahlkarte nennt die Formalladung (Salpetersäure, Review W2)', async ({ page }) => {
    await openApp(page, '?molekuel=salpetersaeure');
    // Ladungen aus NGL lesen und das negativ geladene O antippen (über den Adapter)
    await page.evaluate(() => {
      const v = (window as any).sivexViewer.app.testHooks.panes[0].view;
      let target: any = null;
      v.component.structure.eachAtom((a: any) => { if (!target && a.formalCharge === -1) target = { index: a.index, element: a.element, atomname: a.atomname, resname: '', resno: 0, chainname: '', formalCharge: -1 }; });
      v.handlePick({ atom: target, component: v.component });
    });
    await expect(page.locator('.selection-card')).toContainText('Formalladung −1');
    await expect(page.locator('.selection-card sup')).toHaveText('−');
  });

  test('Bildexport liefert eine PNG-Datei', async ({ page }) => {
    await openApp(page, '?molekuel=benzol');
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('[data-key=photo]')]);
    expect(download.suggestedFilename()).toBe('Benzol.png');
    const path = await download.path();
    const fs = await import('node:fs');
    const buf = fs.readFileSync(path!);
    expect([...buf.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(buf.readUInt32BE(16)).toBe(1440 * 2); // doppelte Größe (Standard)
  });

  test('Hell/Dunkel, Präsentationsmodus, Hilfe', async ({ page }) => {
    await openApp(page, '');
    const theme0 = await page.getAttribute('.app', 'data-theme');
    await page.click('[data-key=theme]');
    const theme1 = await page.getAttribute('.app', 'data-theme');
    expect(theme1).not.toBe(theme0);
    const bg = await page.evaluate(() => (window as any).sivexViewer.app.testHooks.panes[0].view.stage.getParameters().backgroundColor);
    expect(bg).toBe(theme1 === 'dark' ? '#10161e' : '#e8edf3');
    await page.click('[data-key=present]');
    await expect(page.locator('.dock')).toBeHidden();
    await expect(page.locator('.topbar')).toBeHidden();
    await expect(page.locator('.exit-presentation')).toBeVisible();
    await page.click('.exit-presentation');
    await expect(page.locator('.dock')).toBeVisible();
    await page.click('[data-key=help]');
    await expect(page.locator('dialog.help')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('dialog.help')).toBeHidden();
  });

  test('Protein: Schnellwahl, Farben und Liganden wirken tatsächlich', async ({ page }) => {
    await openApp(page, '?molekuel=haemoglobin');
    let r = await reprs(page);
    expect(r.map((x) => x.type)).toEqual(['cartoon', 'ball+stick']);
    expect(r[0].colorScheme).toBe('sstruc');
    await page.click('[data-key=color-chain]');
    expect((await reprs(page))[0].colorScheme).toBe('chainname');
    await page.click('[data-key=color-rainbow]');
    expect((await reprs(page))[0].colorScheme).toBe('residueindex');
    await page.click('[data-key=ligands]');
    expect((await reprs(page))[1].visible).toBe(false);
    for (const [preset, types] of [['backbone', ['backbone', 'ball+stick']], ['atoms', ['licorice', 'spacefill']], ['spacefill', ['licorice', 'spacefill']], ['surface', ['cartoon', 'surface', 'ball+stick']], ['cartoon', ['cartoon', 'ball+stick']]] as const) {
      await page.click(`[data-key=preset-${preset}]`);
      await expect.poll(async () => (await reprs(page)).map((x) => x.type)).toEqual(types);
    }
    // Häm-Gruppen werden als Liganden gezeigt: 4 × HEM (je 43 Atome) und 2 × PO4 (in 4HHB nur das P-Atom modelliert)
    const lig = (await reprs(page)).find((x) => x.type === 'ball+stick')!;
    expect(lig.atomCount).toBe(4 * 43 + 2 * 1);
  });

  test('Myoglobin: eine Kette, Häm mit gebundenem O₂ als Liganden', async ({ page }) => {
    const t = await openApp(page, '?molekuel=myoglobin');
    expect((await state(page)).panes[0].title).toBe('Myoglobin (Oxy-Form)');
    const r = await reprs(page);
    expect(r.map((x) => x.type)).toEqual(['cartoon', 'ball+stick']);
    // 1 × HEM (43 Atome), 1 × O₂, 2 × Sulfat
    expect(r[1].atomCount).toBe(43 + 2 + 2 * 5);
    expect(await page.evaluate(() => (window as any).sivexViewer.app.testHooks.panes[0].molecule.macro.chains.length)).toBe(1);
    expect(t.errors).toEqual([]);
  });

  test('GFP: der Chromophor ist Teil der Kette und erscheint trotzdem unter „Liganden“', async ({ page }) => {
    await openApp(page, '?molekuel=gfp');
    const cro = await page.evaluate(() => {
      const s = (window as any).sivexViewer.app.testHooks.panes[0].view.component.structure;
      let atoms = 0, polymer = 0;
      s.eachAtom((a: any) => { if (a.resname === 'CRO') { atoms++; if (a.isPolymer()) polymer++; } });
      return { atoms, polymer };
    });
    expect(cro.atoms).toBe(22);
    expect(cro.polymer).toBe(22);
    const lig = async () => (await reprs(page)).find((x) => x.type === 'ball+stick')!;
    expect((await lig()).atomCount).toBe(22);
    await page.click('[data-key=ligands]');
    expect((await lig()).visible).toBe(false);
  });
});

test.describe('Grundansicht im freien Bereich', () => {
  /** Lage des Moleküls (Atommitten ohne Wasser) und der Leisten in Bildschirmpixeln */
  const extent = (page: Page, pane = 0) => page.evaluate((i) => {
    const v = (window as any).sivexViewer.app.testHooks.panes[i].view;
    const r = v.canvas.getBoundingClientRect();
    const e = { top: 1e9, bottom: -1e9, left: 1e9, right: -1e9 };
    v.component.structure.eachAtom((a: any) => {
      if (a.isWater()) return;
      const q = v.stage.viewerControls.getPositionOnCanvas(a.positionToVector3());
      e.top = Math.min(e.top, r.bottom - q.y); e.bottom = Math.max(e.bottom, r.bottom - q.y);
      e.left = Math.min(e.left, r.left + q.x); e.right = Math.max(e.right, r.left + q.x);
    });
    return { ...e, canvas: { left: r.left, right: r.right }, bar: document.querySelector('.topbar')!.getBoundingClientRect().bottom, dock: document.querySelector('.dock')!.getBoundingClientRect().top };
  }, pane);
  const expectFree = (e: Awaited<ReturnType<typeof extent>>) => {
    expect(e.top).toBeGreaterThan(e.bar);
    expect(e.bottom).toBeLessThan(e.dock);
    expect(e.left).toBeGreaterThan(e.canvas.left);
    expect(e.right).toBeLessThan(e.canvas.right);
  };

  for (const [w, h] of [[1080, 810], [810, 1080], [1440, 900]] as const) {
    test(`Moleküle liegen vollständig zwischen Kopfleiste und Dock (${w} × ${h})`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      for (const id of ['myoglobin', 'haemoglobin', 'trna', 'oelsaeure']) {
        await openApp(page, `?molekuel=${id}`);
        expectFree(await extent(page));
      }
    });
  }

  test('geteilte Ansicht, orthografische Projektion und „Zentrieren“ passen ebenfalls ein', async ({ page }) => {
    await page.setViewportSize({ width: 1080, height: 810 });
    await openApp(page, '?molekuel=myoglobin');
    await page.click('[data-key=mode-split]');
    await waitIdle(page);
    expectFree(await extent(page, 0));
    expectFree(await extent(page, 1));
    await page.click('[data-key=mode-single]');
    await page.waitForTimeout(300);
    await page.evaluate(() => { const v = (window as any).sivexViewer.app.testHooks.panes[0].view; v.setOptions({ projection: 'orthographic' }); v.resetView(); });
    await page.waitForTimeout(300); // Kameramatrizen gelten erst nach dem nächsten Bild
    expectFree(await extent(page));
    await rotateCamera(page, 0, 1.2);
    await page.keyboard.press('c');
    await page.waitForTimeout(300);
    expectFree(await extent(page));
  });

  test('selbst gewählter Blick bleibt, wenn sich das Dock ändert; unberührte Grundansicht passt sich an', async ({ page }) => {
    await page.setViewportSize({ width: 1080, height: 810 });
    await openApp(page, '?molekuel=myoglobin');
    await page.click('[data-key=preset-atoms]'); // Dock wird höher (Modellregler)
    await page.waitForTimeout(300);
    expectFree(await extent(page));
    await page.evaluate(() => (window as any).sivexViewer.app.testHooks.panes[0].view.stage.viewerControls.zoom(0.3));
    const before = await camera(page);
    await page.click('[data-key=preset-cartoon]');
    await page.waitForTimeout(300);
    expect(await camera(page)).toEqual(before);
  });

  test('Bildexport: Molekül in der Bildmitte, danach wieder im freien Bereich', async ({ page }) => {
    await page.setViewportSize({ width: 1080, height: 810 });
    await openApp(page, '?molekuel=myoglobin');
    const [before, during, after] = await page.evaluate(async () => {
      const v = (window as any).sivexViewer.app.testHooks.panes[0].view;
      const y = () => v.stage.viewer.camera.position.y;
      const b = y();
      const job = v.exportPng({ scale: 1, transparent: false });
      const d = y();
      await job;
      return [b, d, y()];
    });
    expect(before).not.toBe(0);
    expect(during).toBe(0);
    expect(after).toBe(before);
  });
});

test.describe('Werkzeuge: Ebenen, Bewegen, Ansicht, Info', () => {
  test('Ebenen hinzufügen, ausblenden, einfärben, durchsichtig machen, entfernen', async ({ page }) => {
    await openApp(page, '?molekuel=ubiquitin');
    await page.click('[data-key=tools]');
    await page.click('[data-key=add-layer]');
    await page.click('[data-key=add-surface]');
    await expect.poll(async () => (await reprs(page)).map((x) => x.type)).toEqual(['cartoon', 'surface']);
    const st = await state(page);
    const surfaceId = await page.evaluate(() => (window as any).sivexViewer.app.testHooks.panes[0].layers[1].id);
    await page.locator(`[data-key="op-${surfaceId}"]`).fill('0.3');
    await page.locator(`[data-key="op-${surfaceId}"]`).dispatchEvent('change');
    expect((await reprs(page))[1].opacity).toBeCloseTo(0.3, 5);
    await page.click(`[data-key="lc-${surfaceId}-uniform"]`);
    expect((await reprs(page))[1].colorScheme).toBe('uniform');
    await page.click(`[data-key="vis-${surfaceId}"]`);
    expect((await reprs(page))[1].visible).toBe(false);
    await page.click(`[data-key="del-${surfaceId}"]`);
    expect((await reprs(page)).map((x) => x.type)).toEqual(['cartoon']);
    // Letzte Ebene lässt sich nicht löschen
    await expect(page.locator('[data-key^="del-"]').first()).toBeDisabled();
    expect(st.panes[0].layers).toEqual(['cartoon', 'surface']);
    // Alle Ebenenarten lassen sich anlegen
    for (const kind of ['ribbon', 'backbone', 'model', 'hyperball', 'ligands']) {
      await page.click('[data-key=add-layer]');
      await page.click(`[data-key=add-${kind}]`);
    }
    await expect.poll(async () => (await reprs(page)).length).toBe(1 + 1 + 1 + 2 + 1 + 1);
  });

  test('Strukturdrehung um x, y, z: NGL zeigt exakt die vom Core berechneten Koordinaten; Originaldaten unverändert', async ({ page }) => {
    await openApp(page, '?molekuel=l-milchsaeure');
    const original = await nglPositions(page);
    const camBefore = await camera(page);
    await page.click('[data-key=tools]');
    await page.click('[data-key=tab-transform]');
    for (const axis of ['x', 'y', 'z']) {
      await page.click(`[data-key=rot-${axis}-pos]`);
      expect(maxAbsDiff(await nglPositions(page), await corePositions(page))).toBeLessThan(1e-4);
    }
    // Kamera bleibt unberührt: Strukturtransformation ≠ Kamerabewegung
    expect(await camera(page)).toEqual(camBefore);
    // Drehung um x um +90°: y → z (Rechte-Hand-Regel), um den Schwerpunkt
    await page.click('[data-key=restore]');
    await page.click('[data-key=rot-x-pos]');
    const rot = await nglPositions(page);
    const n = original.length / 3;
    const c = [0, 1, 2].map((k) => original.filter((_, i) => i % 3 === k).reduce((a, b) => a + b, 0) / n);
    for (let i = 0; i < n; i++) {
      expect(rot[3 * i] - c[0]).toBeCloseTo(original[3 * i] - c[0], 3);
      expect(rot[3 * i + 1] - c[1]).toBeCloseTo(-(original[3 * i + 2] - c[2]), 3);
      expect(rot[3 * i + 2] - c[2]).toBeCloseTo(original[3 * i + 1] - c[1], 3);
    }
    await page.click('[data-key=undo]');
    expect(maxAbsDiff(await nglPositions(page), original)).toBeLessThan(1e-4);
    const frozen = await page.evaluate(() => { const m = (window as any).sivexViewer.app.testHooks.panes[0].molecule; return Object.isFrozen(m) && Object.isFrozen(m.atoms); });
    expect(frozen).toBe(true);
  });

  test('Spiegelung ist eine echte Koordinatenspiegelung und kehrt die Händigkeit um', async ({ page }) => {
    await openApp(page, '?molekuel=l-milchsaeure');
    const volume = (p: number[]) => {
      // Stereozentrum C2 (Index 1), Nachbarn 0, 2, 3
      const v = (i: number) => [p[3 * i], p[3 * i + 1], p[3 * i + 2]];
      const [c, a, b, d] = [v(1), v(0), v(2), v(3)];
      const s = (x: number[], y: number[]) => x.map((t, k) => t - y[k]);
      const [u, w, z] = [s(a, c), s(b, c), s(d, c)];
      return u[0] * (w[1] * z[2] - w[2] * z[1]) - u[1] * (w[0] * z[2] - w[2] * z[0]) + u[2] * (w[0] * z[1] - w[1] * z[0]);
    };
    const v0 = volume(await nglPositions(page));
    await page.click('[data-key=tools]');
    await page.click('[data-key=tab-transform]');
    for (const plane of ['xy', 'xz', 'yz']) {
      await page.click(`[data-key=mir-${plane}]`);
      expect(Math.sign(volume(await nglPositions(page)))).toBe(-Math.sign(v0));
      await expect(page.locator('.status-chip')).toHaveText('Spiegelbild des Originals');
      await page.click('[data-key=undo]');
      expect(Math.sign(volume(await nglPositions(page)))).toBe(Math.sign(v0));
    }
    // Zweimal spiegeln = Drehung: Händigkeit wie Original
    await page.click('[data-key=mir-xy]');
    await page.click('[data-key=mir-yz]');
    expect(Math.sign(volume(await nglPositions(page)))).toBe(Math.sign(v0));
    await expect(page.locator('.status-chip')).toHaveText('Gedreht');
    await expect(page.locator('.history li')).toHaveCount(2);
    await page.click('[data-key=restore]');
    await expect(page.locator('.status-chip')).toHaveText('Originallage');
  });

  test('Protein spiegeln: Cartoon folgt den gespiegelten Koordinaten', async ({ page }) => {
    await openApp(page, '?molekuel=crambin');
    const original = await nglPositions(page);
    await page.click('[data-key=tools]');
    await page.click('[data-key=tab-transform]');
    await page.click('[data-key=mir-yz]');
    const m = await nglPositions(page);
    const n = original.length / 3;
    const cx = original.filter((_, i) => i % 3 === 0).reduce((a, b) => a + b, 0) / n;
    for (let i = 0; i < n; i += 37) {
      expect(m[3 * i] - cx).toBeCloseTo(-(original[3 * i] - cx), 3);
      expect(m[3 * i + 1]).toBeCloseTo(original[3 * i + 1], 3);
    }
  });

  test('Koordinatenachsen, Projektion, Standardansichten, Qualität', async ({ page }) => {
    await openApp(page, '?molekuel=ammoniak');
    await page.click('[data-key=tools]');
    await page.click('[data-key=tab-transform]');
    await page.check('[data-key=axes]');
    expect(await page.evaluate(() => !!(window as any).sivexViewer.app.testHooks.panes[0].view.axesShape)).toBe(true);
    await page.click('[data-key=tab-view]');
    await page.click('[data-key=proj-orthographic]');
    expect(await page.evaluate(() => (window as any).sivexViewer.app.testHooks.panes[0].view.stage.getParameters().cameraType)).toBe('orthographic');
    const expected: Record<string, number[]> = { front: [0, 0, 0, 1], back: [0, 1, 0, 0], top: [Math.SQRT1_2, 0, 0, Math.SQRT1_2], right: [0, -Math.SQRT1_2, 0, Math.SQRT1_2] };
    for (const [v, q] of Object.entries(expected)) {
      await page.click(`[data-key=sv-${v}]`);
      (await camera(page)).rotation.forEach((x, k) => expect(x).toBeCloseTo(q[k], 5));
    }
    await page.click('[data-key=quality-presentation]');
    expect(await page.evaluate(() => (window as any).sivexViewer.app.testHooks.panes[0].view.stage.getParameters().quality)).toBe('high');
    await page.click('[data-key=tab-info]');
    await expect(page.locator('dl.info')).toContainText('PubChem CID 222');
    await expect(page.locator('dl.info')).toContainText('Experimentelle Gasphasengeometrie');
  });

  test('Atomauswahl mit Abstand und Winkel', async ({ page }) => {
    await openApp(page, '?molekuel=wasser');
    const pick = (i: number) => page.evaluate((k) => {
      const v = (window as any).sivexViewer.app.testHooks.panes[0].view;
      const ap = v.component.structure.getAtomProxy(k);
      v.handlePick({ atom: ap, component: v.component });
    }, i);
    await pick(1); await pick(0); await pick(2);
    await expect(page.locator('.selection-card')).toBeVisible();
    await expect(page.locator('.selection-card dd').first()).toHaveText('96 pm (0,958 Å)');
    await expect(page.locator('.selection-card dd').last()).toHaveText('104,5°');
    expect((await reprs(page)).some((r) => r.sele === '@1,0,2')).toBe(true);
    await page.keyboard.press('Escape');
    await expect(page.locator('.selection-card')).toBeHidden();
  });
});

test.describe('Geteilte Ansicht', () => {
  test('zweiter Renderer entsteht erst beim Aktivieren und wird beim Schließen freigegeben', async ({ page }) => {
    await openApp(page, '');
    expect(await page.locator('canvas').count()).toBe(1);
    const gl0 = await glContexts(page);
    await page.click('[data-key=mode-split]');
    await waitIdle(page);
    expect(await page.locator('canvas').count()).toBe(2);
    expect((await glContexts(page)).live).toBe(gl0.live + 1);
    await page.click('[data-key=mode-single]');
    await expect.poll(async () => (await glContexts(page)).live).toBe(gl0.live);
    expect(await page.locator('canvas').count()).toBe(1);
  });

  test('wiederholtes Aktivieren (25×): keine Kontext- oder Speicherlecks, keine Fehler', async ({ page }) => {
    test.setTimeout(300_000);
    const t = await openApp(page, '?molekuel=haemoglobin');
    const gl0 = await glContexts(page);
    const h0 = await heapMB(page);
    for (let i = 0; i < 25; i++) {
      await page.click('[data-key=mode-split]');
      await waitIdle(page);
      await page.click('[data-key=mode-single]');
    }
    await expect.poll(async () => (await glContexts(page)).live).toBe(gl0.live);
    const h1 = await heapMB(page);
    test.info().annotations.push({ type: 'messwert', description: `Heap vor ${h0.toFixed(1)} MB, nach 25× Split ${h1.toFixed(1)} MB; Kontexte erzeugt ${(await glContexts(page)).created}` });
    expect(h1 - h0).toBeLessThan(40);
    expect(t.errors).toEqual([]);
  });

  test('unabhängige Moleküle, Darstellungen und Transformationen; aktive Ansicht gekennzeichnet', async ({ page }) => {
    await openApp(page, '?molekuel=l-milchsaeure');
    await page.click('[data-key=mode-split]');
    await waitIdle(page);
    await page.locator('.pane[data-pane=B]').click({ position: { x: 40, y: 300 } });
    await expect(page.locator('.pane[data-pane=B]')).toHaveClass(/active/);
    await loadCatalog(page, 'D-Milchsäure');
    let s = await state(page);
    expect(s.panes.map((p: any) => p.title)).toEqual(['L-Milchsäure', 'D-Milchsäure']);
    await page.click('.stop:has-text("Kalotte")');
    s = await state(page);
    expect(s.panes.map((p: any) => p.blend)).toEqual([1, 2]);
    await page.click('[data-key=tools]');
    await page.click('[data-key=tab-transform]');
    await page.click('[data-key=mir-xy]');
    s = await state(page);
    expect(s.panes.map((p: any) => p.mirrored)).toEqual([false, true]);
    // Gespiegelte L-Form (A) gegen D-Form (B): nach Spiegelung von A gleiche Händigkeit
    await page.locator('.pane[data-pane=A]').click({ position: { x: 40, y: 300 } });
    await expect(page.locator('.panel-target')).toContainText('Ansicht A');
    await page.click('[data-key=mir-xy]');
    s = await state(page);
    expect(s.panes.map((p: any) => p.mirrored)).toEqual([true, true]);
    // Darstellungskopplung: Regler wirkt auf beide
    await page.click('[data-key=couple-display]');
    await page.click('.stop:has-text("Stab")');
    s = await state(page);
    expect(s.panes.map((p: any) => p.blend)).toEqual([0, 0]);
  });

  test('Kamerakopplung: Drehung und Zoom folgen, Verschiebung nur wenn gewählt; keine Rückkopplungsschleife', async ({ page }) => {
    await openApp(page, '?molekuel=benzol');
    await page.click('[data-key=mode-split]');
    await waitIdle(page);
    await page.evaluate(() => {
      const panes = (window as any).sivexViewer.app.testHooks.panes;
      (window as any).__events = [0, 0];
      panes.forEach((p: any, i: number) => p.view.onCameraChange(() => { (window as any).__events[i]++; }));
    });
    await rotateCamera(page, 0, 0.7);
    const a = await camera(page, 0), b = await camera(page, 1);
    b.rotation.forEach((v, k) => expect(v).toBeCloseTo(a.rotation[k], 6));
    const ev = await page.evaluate(() => (window as any).__events);
    expect(ev[0]).toBeGreaterThan(0);
    expect(ev[1]).toBe(0); // B wurde ohne eigenes Ereignis nachgeführt: keine Schleife
    // Zoom relativ zur Grundansicht
    await page.evaluate(() => { const v = (window as any).sivexViewer.app.testHooks.panes[0].view; v.stage.viewerControls.zoom(-0.3); });
    const a2 = await camera(page, 0), b2 = await camera(page, 1);
    const ha = await page.evaluate(() => (window as any).sivexViewer.app.testHooks.panes[0].view.getHomeCamera().distance);
    const hb = await page.evaluate(() => (window as any).sivexViewer.app.testHooks.panes[1].view.getHomeCamera().distance);
    expect(b2.distance / hb).toBeCloseTo(a2.distance / ha, 5);
    // Verschiebung standardmäßig entkoppelt
    const bPos = (await camera(page, 1)).position;
    await page.evaluate(() => (window as any).sivexViewer.app.testHooks.panes[0].view.stage.viewerControls.translate([2, 0, 0]));
    expect((await camera(page, 1)).position).toEqual(bPos);
    await page.click('[data-key=couple-translation]');
    await page.evaluate(() => (window as any).sivexViewer.app.testHooks.panes[0].view.stage.viewerControls.translate([1, 0, 0]));
    // Gekoppelt: B übernimmt die Verschiebung von A gegenüber dessen Grundansicht (hier insgesamt +3 Å in x)
    const homes = await page.evaluate(() => (window as any).sivexViewer.app.testHooks.panes.map((p: any) => p.view.getHomeCamera().position));
    const aNow = (await camera(page, 0)).position, bNow = (await camera(page, 1)).position;
    [0, 1, 2].forEach((k) => expect(bNow[k] - homes[1][k]).toBeCloseTo(aNow[k] - homes[0][k], 4));
    expect(aNow[0] - homes[0][0]).toBeCloseTo(3, 4);
    // Drehung entkoppeln
    await page.click('[data-key=couple-rotation]');
    const bRot = (await camera(page, 1)).rotation;
    await rotateCamera(page, 0, 0.5);
    expect((await camera(page, 1)).rotation).toEqual(bRot);
    // Drehen in B wirkt nicht auf A zurück, wenn entkoppelt; Auto-Drehung gekoppelt läuft nicht doppelt
    await page.click('[data-key=couple-rotation]');
    await page.click('[data-key=spin]');
    await page.waitForTimeout(600);
    // Beide Kameras im selben Augenblick lesen (die Drehung läuft weiter)
    const [a3, b3] = await page.evaluate(() => (window as any).sivexViewer.app.testHooks.panes.map((p: any) => p.view.getCamera()));
    b3.rotation.forEach((v: number, k: number) => expect(v).toBeCloseTo(a3.rotation[k], 4));
  });

  test('Vergleichen startet B mit A\'s gekoppelter Blickrichtung und Zoom, aber eigener Bildmitte (Review F2)', async ({ page }) => {
    await openApp(page, '?molekuel=coffein');
    await rotateCamera(page, 0, 0.6);
    await page.evaluate(() => (window as any).sivexViewer.app.testHooks.panes[0].view.stage.viewerControls.zoom(-0.2));
    await page.evaluate(() => (window as any).sivexViewer.app.testHooks.panes[0].view.stage.viewerControls.translate([1.5, 0, 0]));
    await page.click('[data-key=mode-split]');
    await waitIdle(page);
    const [a, b, ha, hb] = await page.evaluate(() => {
      const ps = (window as any).sivexViewer.app.testHooks.panes;
      return [ps[0].view.getCamera(), ps[1].view.getCamera(), ps[0].view.getHomeCamera(), ps[1].view.getHomeCamera()];
    });
    b.rotation.forEach((v: number, k: number) => expect(v).toBeCloseTo(a.rotation[k], 5));
    expect(b.distance / hb.distance).toBeCloseTo(a.distance / ha.distance, 4);
    // Verschiebung ist standardmäßig nicht gekoppelt: B bleibt in seiner eigenen Bildmitte
    b.position.forEach((v: number, k: number) => expect(v).toBeCloseTo(hb.position[k], 4));
  });

  test('S schnell zweimal: kein Fehler, kein verwaister Renderer (Review F2)', async ({ page }) => {
    const t = await openApp(page, '?molekuel=haemoglobin');
    const gl0 = await glContexts(page);
    await page.keyboard.press('s');
    await page.keyboard.press('s');
    await page.waitForTimeout(1500);
    expect(await page.locator('canvas').count()).toBe(1);
    await expect.poll(async () => (await glContexts(page)).live).toBe(gl0.live);
    expect((await state(page)).split).toBe(false);
    await expect(page.locator('.toast.bad')).toHaveCount(0);
    expect(t.errors).toEqual([]);
  });

  test('gekoppelte Verschiebung bei verschieden großen Molekülen: gleicher Anteil am Bild (Review F2)', async ({ page }) => {
    await openApp(page, '?molekuel=benzol');
    await page.click('[data-key=mode-split]');
    await waitIdle(page);
    await page.click('[data-key=target-B]');
    await loadCatalog(page, 'Hämoglobin');
    await waitIdle(page);
    await page.click('[data-key=couple-translation]');
    await page.evaluate(() => (window as any).sivexViewer.app.testHooks.panes[0].view.stage.viewerControls.translate([1, 0, 0]));
    const [a, b, ha, hb] = await page.evaluate(() => {
      const ps = (window as any).sivexViewer.app.testHooks.panes;
      return [ps[0].view.getCamera(), ps[1].view.getCamera(), ps[0].view.getHomeCamera(), ps[1].view.getHomeCamera()];
    });
    expect(hb.distance).toBeGreaterThan(3 * ha.distance);
    [0, 1, 2].forEach((k) => expect((b.position[k] - hb.position[k]) / hb.distance).toBeCloseTo((a.position[k] - ha.position[k]) / ha.distance, 4));
  });

  test('Liganden-Schalter mit Darstellungskopplung: beide Ansichten im selben Zustand (Review F2)', async ({ page }) => {
    await openApp(page, '?molekuel=haemoglobin');
    await page.click('[data-key=mode-split]');
    await waitIdle(page);
    const ligands = async () => page.evaluate(() => (window as any).sivexViewer.app.testHooks.panes.map((p: any) => !!p.layers.find((l: any) => l.kind === 'ligands')?.visible));
    // Nur B umschalten (ungekoppelt), dann gekoppelt von A aus: Ziel ist A's umgekehrter Zustand für beide
    await page.click('[data-key=target-B]');
    await page.click('[data-key=ligands]');
    const before = await ligands();
    expect(before[0]).not.toBe(before[1]);
    await page.click('[data-key=couple-display]');
    await page.click('[data-key=target-A]');
    await page.click('[data-key=ligands]');
    const after = await ligands();
    expect(after).toEqual([!before[0], !before[0]]);
  });

  test('„Zentrieren“ ohne Auswahl ändert die Grundansicht nicht (Review F2)', async ({ page }) => {
    await openApp(page, '?molekuel=coffein');
    const h0 = await page.evaluate(() => (window as any).sivexViewer.app.testHooks.panes[0].view.getHomeCamera());
    await rotateCamera(page, 0, 0.9);
    await page.keyboard.press('c');
    const h1 = await page.evaluate(() => (window as any).sivexViewer.app.testHooks.panes[0].view.getHomeCamera());
    expect(h1).toEqual(h0);
  });

  test('individuelles Zurücksetzen je Ansicht', async ({ page }) => {
    await openApp(page, '?molekuel=benzol');
    await page.click('[data-key=mode-split]');
    await waitIdle(page);
    await page.click('[data-key=couple-rotation]');
    await page.click('[data-key=couple-zoom]');
    await page.evaluate(() => (window as any).sivexViewer.app.testHooks.panes[1].view.stage.viewerControls.zoom(-0.5));
    await rotateCamera(page, 1, 0.8);
    await rotateCamera(page, 0, 0.4);
    const a = await camera(page, 0);
    // Bearbeitungsziel B wählen, dann „Ansicht zurücksetzen“ im Dock
    await page.click('[data-key=target-B]');
    await page.click('[data-key=reset]');
    // B ist wieder in seiner Grundansicht (Molekül zentriert und eingepasst), A bleibt unverändert
    const [b, homeB] = await page.evaluate(() => { const v = (window as any).sivexViewer.app.testHooks.panes[1].view; return [v.getCamera(), v.getHomeCamera()]; });
    expect(b.distance).toBeCloseTo(homeB.distance, 6);
    b.position.forEach((v: number, k: number) => expect(v).toBeCloseTo(homeB.position[k], 6));
    const bounds = await page.evaluate(() => { const v = (window as any).sivexViewer.app.testHooks.panes[1].view; const c = v.component.structure.center; return [-c.x, -c.y, -c.z]; });
    b.position.forEach((v: number, k: number) => expect(v).toBeCloseTo(bounds[k], 3));
    expect(await camera(page, 0)).toEqual(a);
  });
});

test.describe('Ressourcen', () => {
  test('30× Moleküle wechseln: Komponenten und Darstellungen werden freigegeben', async ({ page }) => {
    test.setTimeout(300_000);
    const t = await openApp(page, '');
    const h0 = await heapMB(page);
    const names = ['Benzol', 'Hämoglobin', 'Coffein', 'Lysozym', 'Glucopyranose', 'B-DNA'];
    for (let i = 0; i < 30; i++) await loadCatalog(page, names[i % names.length]);
    const comps = await page.evaluate(() => { let n = 0; (window as any).sivexViewer.app.testHooks.panes[0].view.stage.eachComponent(() => n++); return n; });
    expect(comps).toBeLessThanOrEqual(2); // Struktur + höchstens Aromatenkreis
    const h1 = await heapMB(page);
    test.info().annotations.push({ type: 'messwert', description: `Heap vor ${h0.toFixed(1)} MB, nach 30 Ladevorgängen ${h1.toFixed(1)} MB` });
    expect(h1 - h0).toBeLessThan(60);
    expect((await glContexts(page)).live).toBe(1);
    expect(t.errors).toEqual([]);
  });

  test('WebGL-Kontextverlust: Hinweis und Wiederaufbau mit Zustand', async ({ page }) => {
    await openApp(page, '?molekuel=l-milchsaeure');
    await page.click('[data-key=tools]');
    await page.click('[data-key=tab-transform]');
    await page.click('[data-key=mir-xy]');
    const mirrored = await nglPositions(page);
    await page.evaluate(() => {
      const c = document.querySelector('.pane[data-pane=A] canvas') as HTMLCanvasElement;
      const gl = (c.getContext('webgl2') ?? c.getContext('webgl')) as WebGLRenderingContext;
      gl.getExtension('WEBGL_lose_context')!.loseContext();
    });
    await expect(page.locator('.context-lost')).toBeVisible();
    await page.click('.context-lost button');
    await expect(page.locator('.context-lost')).toHaveCount(0);
    await waitIdle(page);
    expect(maxAbsDiff(await nglPositions(page), mirrored)).toBeLessThan(1e-4);
  });
});
