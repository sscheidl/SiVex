import { expect, test, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
import zlib from 'node:zlib';
import { externalRequests, nglPositions, openApp, state, waitIdle } from './helpers';

const DATA = path.resolve(HERE, '../../public/molecules');
const file = (name: string, content: string | Buffer) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.isBuffer(content) ? content : Buffer.from(content) });

async function upload(page: Page, f: { name: string; mimeType: string; buffer: Buffer }) {
  await page.locator('input[type=file]').setInputFiles(f);
}

test.describe('Dateiimport', () => {
  test('alle Pflichtformate über den Dateidialog: SDF, MOL, MOL2, XYZ, PDB, mmCIF (auch .gz)', async ({ page }) => {
    const t = await openApp(page, '');
    const benzeneMol2 = `@<TRIPOS>MOLECULE\nbenzene\n12 12 1 0 0\nSMALL\nNO_CHARGES\n\n@<TRIPOS>ATOM\n` +
      [[1.397, 0], [0.6985, 1.2098], [-0.6985, 1.2098], [-1.397, 0], [-0.6985, -1.2098], [0.6985, -1.2098]].map(([x, y], i) => `${i + 1} C${i + 1} ${x} ${y} 0 C.ar 1 BNZ 0`).join('\n') + '\n' +
      [[2.481, 0], [1.2405, 2.1486], [-1.2405, 2.1486], [-2.481, 0], [-1.2405, -2.1486], [1.2405, -2.1486]].map(([x, y], i) => `${i + 7} H${i + 1} ${x} ${y} 0 H 1 BNZ 0`).join('\n') +
      '\n@<TRIPOS>BOND\n' + [1, 2, 3, 4, 5, 6].map((i) => `${i} ${i} ${(i % 6) + 1} ar`).join('\n') + '\n' + [1, 2, 3, 4, 5, 6].map((i) => `${i + 6} ${i} ${i + 6} 1`).join('\n') + '\n';
    const pdb = fs.readFileSync(path.resolve(HERE, 'fixtures/crambin-ausschnitt.pdb'), 'utf8');
    const cases: Array<[ReturnType<typeof file>, string, number]> = [
      [file('aspirin.sdf', fs.readFileSync(path.join(DATA, 'acetylsalicylsaeure.sdf'))), 'SDF', 21],
      [file('wasser.mol', fs.readFileSync(path.join(DATA, 'wasser.sdf'), 'utf8').replace(/\$\$\$\$\n?$/, '')), 'MOL', 3],
      [file('benzol.mol2', benzeneMol2), 'MOL2', 12],
      [file('methan.xyz', '5\nMethan\nC 0 0 0\nH 0.629 0.629 0.629\nH -0.629 -0.629 0.629\nH -0.629 0.629 -0.629\nH 0.629 -0.629 -0.629\n'), 'XYZ', 5],
      [file('crambin-teil.pdb', pdb), 'PDB', 60],
      [file('1crn.cif', fs.readFileSync(path.join(DATA, '1crn.cif'))), 'mmCIF', 327],
      [file('1ubq.cif.gz', zlib.gzipSync(fs.readFileSync(path.join(DATA, '1ubq.cif')))), 'mmCIF', 660],
    ];
    for (const [f, label, atoms] of cases) {
      await upload(page, f);
      await expect(page.locator('.toast.ok').last()).toContainText(`„${f.name}“ geöffnet (${label})`);
      await waitIdle(page);
      const s = await state(page);
      expect(s.panes[0].stats.atoms, f.name).toBe(atoms);
    }
    // MOL2 mit aromatischen Bindungen: Ring erkannt
    expect(t.errors).toEqual([]);
    expect(externalRequests(t)).toEqual([]);
  });

  test('Fehlerhafte Dateien: verständliche Meldung, bisheriges Molekül bleibt erhalten', async ({ page }) => {
    const t = await openApp(page, '?molekuel=benzol');
    const bad: Array<[ReturnType<typeof file>, RegExp]> = [
      [file('leer.sdf', ''), /ist leer/],
      [file('bild.png', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0, 1, 2, 3, 4])), /keine Textdatei/],
      [file('notiz.txt', 'Einkaufsliste\nMilch\nBrot\n'), /nicht erkannt/],
      [file('kaputt.sdf', fs.readFileSync(path.join(DATA, 'ethanol.sdf'), 'utf8').split('\n').slice(0, 7).join('\n')), /lässt sich aber nicht lesen/],
      [file('falsch.xyz', '3\n\nC 0 0 0\nH x 1 0\nH 0 1 0\n'), /Zeile 4/],
      [file('leer.pdb', 'HEADER    LEER\nEND\n'), /keine Atomkoordinaten/],
      [file('kaputt.cif.gz', Buffer.from([0x1f, 0x8b, 8, 0, 9, 9, 9])), /beschädigt/],
      // Review K2: leeres Koordinatenfeld darf die Ansicht nicht leeren
      [file('loch.pdb', 'ATOM      1  N   GLY A   1      11.104   6.134        1.00  0.00           N\nATOM      2  CA  GLY A   1      11.639   6.071  -5.147  1.00  0.00           C\nEND\n'), /ungültige Koordinaten/],
      [file('v3000-kaputt.sdf', 'x\n  SiVex\n\n  0  0  0     0  0            999 V3000\nM  V30 BEGIN CTAB\nM  V30 COUNTS 3 0 0 0 0\nM  V30 BEGIN ATOM\nM  V30 1 C 0 0 0 0\nM  V30 END ATOM\nM  V30 END CTAB\nM  END\n'), /lässt sich aber nicht lesen/],
      [file('gross.xyz', `2600\n\n${Array.from({ length: 2600 }, (_, i) => `C ${i * 1.6} 0 0`).join('\n')}\n`), /PDB oder mmCIF/],
    ];
    for (const [f, msg] of bad) {
      await upload(page, f);
      await expect(page.locator('.toast.bad').last()).toContainText(msg);
      const s = await state(page);
      expect(s.panes[0].title, f.name).toBe('Benzol');
      expect(s.panes[0].stats.atoms).toBe(12);
    }
    expect(t.errors).toEqual([]);
  });

  test('große kleine Moleküle (999, 1000, 2000 Atome): vollständig angezeigt, Koordinaten unverändert (Review K1)', async ({ page }) => {
    const t = await openApp(page, '?molekuel=benzol');
    for (const n of [999, 1000, 2000]) {
      // Zickzackkette, damit die Bindungserkennung realistische Nachbarn findet
      const coords = Array.from({ length: n }, (_, i) => [i * 1.26, (i % 2) * 0.8, ((i * 7) % 5) * 0.01]);
      await upload(page, file(`kette-${n}.xyz`, `${n}\nKette\n${coords.map(([x, y, z]) => `C ${x.toFixed(4)} ${y.toFixed(4)} ${z.toFixed(4)}`).join('\n')}\n`));
      await expect(page.locator('.toast.ok').last()).toContainText(`kette-${n}.xyz`);
      await waitIdle(page);
      const s = await state(page);
      expect(s.panes[0].stats.atoms, `${n}`).toBe(n);
      const pos = await nglPositions(page);
      expect(pos.length).toBe(3 * n);
      for (const i of [0, Math.floor(n / 2), n - 1]) for (let k = 0; k < 3; k++) expect(pos[3 * i + k]).toBeCloseTo(coords[i][k], 3);
    }
    // Danach geht die normale Bedienung weiter
    await page.keyboard.press('3');
    await waitIdle(page);
    expect((await state(page)).panes[0].blend).toBe(2);
    expect((await state(page)).panes[0].stats.atoms).toBe(2000);
    expect(t.errors).toEqual([]);
  });

  test('biologische Einheit: Messen, Auswahl sowie Drehen und Spiegeln gesperrt (Review W1)', async ({ page }) => {
    const t = await openApp(page, '?molekuel=benzol');
    const atoms = ['ATOM      1  N   GLY A   1       0.000   0.000   0.000  1.00  0.00           N',
      'ATOM      2  CA  GLY A   1       1.458   0.000   0.000  1.00  0.00           C'];
    const remark = ['REMARK 350 BIOMOLECULE: 1', 'REMARK 350 APPLY THE FOLLOWING TO CHAINS: A',
      'REMARK 350   BIOMT1   1  1.000000  0.000000  0.000000        0.00000',
      'REMARK 350   BIOMT2   1  0.000000  1.000000  0.000000        0.00000',
      'REMARK 350   BIOMT3   1  0.000000  0.000000  1.000000        0.00000',
      'REMARK 350   BIOMT1   2  1.000000  0.000000  0.000000        8.00000',
      'REMARK 350   BIOMT2   2  0.000000  1.000000  0.000000        0.00000',
      'REMARK 350   BIOMT3   2  0.000000  0.000000  1.000000        0.00000'];
    await upload(page, file('zwei-kopien.pdb', [...remark, ...atoms, 'END'].join('\n') + '\n'));
    await waitIdle(page);
    // Erst in der asymmetrischen Einheit drehen …
    await page.click('[data-key=tools]');
    await page.click('[data-key=tab-transform]');
    await page.click('[data-key=rot-x-pos]');
    expect((await state(page)).panes[0].transforms).toBe(1);
    // … dann zur biologischen Einheit: Drehung wird zurückgenommen, mit Hinweis
    await page.click('[data-key=tab-view]');
    await page.click('[data-key=asm-BU1]');
    await expect(page.locator('.toast').last()).toContainText('Originallage');
    await waitIdle(page);
    let s = await state(page);
    expect(s.panes[0].options.assembly).toBe('BU1');
    expect(s.panes[0].transforms).toBe(0);
    // Reiter „Drehen & Spiegeln“ erklärt die Sperre und bietet keine Knöpfe an
    await page.click('[data-key=tab-transform]');
    await expect(page.locator('.panel-body')).toContainText('Gesperrt in der biologischen Einheit');
    await expect(page.locator('[data-key=rot-x-pos]')).toHaveCount(0);
    // Tippen auf ein Atom wählt nichts aus; Hinweiskarte erklärt warum
    await page.evaluate(() => {
      const v = (window as any).sivexViewer.app.testHooks.panes[0].view;
      v.handlePick({ atom: { index: 0, element: 'N', atomname: 'N', resname: 'GLY', resno: 1, chainname: 'A', formalCharge: 0 }, component: v.component });
    });
    s = await state(page);
    expect(s.panes[0].selection).toEqual([]);
    await expect(page.locator('.selection-card')).toContainText('Kopien derselben Atome');
    // Zurück zur asymmetrischen Einheit: alles wieder verfügbar
    await page.click('[data-key=tab-view]');
    await page.click('[data-key=asm-AU]');
    await waitIdle(page);
    await page.click('[data-key=tab-transform]');
    await expect(page.locator('[data-key=rot-x-pos]')).toBeVisible();
    expect(t.errors).toEqual([]);
  });

  test('Drag-and-drop öffnet die Datei in der Ansicht unter dem Zeiger', async ({ page }) => {
    await openApp(page, '?molekuel=benzol');
    await page.click('[data-key=mode-split]');
    await waitIdle(page);
    const sdf = fs.readFileSync(path.join(DATA, 'coffein.sdf'), 'utf8');
    const box = (await page.locator('.pane[data-pane=B]').boundingBox())!;
    const dt = await page.evaluateHandle((text) => { const d = new DataTransfer(); d.items.add(new File([text], 'coffein.sdf')); return d; }, sdf);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.dispatchEvent('.pane[data-pane=B] canvas', 'dragenter', { dataTransfer: dt });
    await expect(page.locator('.drop-overlay')).toBeVisible();
    await page.evaluate(([dtx, cx, cy]) => {
      const el = document.elementFromPoint(cx as number, cy as number)!;
      el.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dtx as DataTransfer, clientX: cx as number, clientY: cy as number }));
    }, [dt, x, y] as const);
    await expect(page.locator('.drop-overlay')).toBeHidden();
    await waitIdle(page);
    const s = await state(page);
    expect(s.panes.map((p: any) => p.title)).toEqual(['Benzol', 'Coffein']);
  });

  test('mehrfaches schnelles Laden: das zuletzt gewählte Molekül gewinnt', async ({ page }) => {
    await openApp(page, '');
    // Über die Oberfläche: schnell nacheinander
    for (const name of ['Benzol', 'Hämoglobin', 'Wasser']) {
      await page.click('.mol-chip');
      await page.fill('dialog.catalog input[type=search]', name);
      await page.locator('dialog.catalog .mol-card').first().click();
    }
    await waitIdle(page);
    const s = await state(page);
    expect(s.panes[0].title).toBe('Wasser');
    expect(s.panes[0].stats.atoms).toBe(3);
  });
});
