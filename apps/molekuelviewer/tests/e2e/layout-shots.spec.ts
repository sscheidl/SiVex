import { test } from '@playwright/test';
import { loadCatalog, openApp, waitIdle } from './helpers';
// Bildschirmfotos für die Dokumentation: SHOT_DIR=docs/screenshots npx playwright test layout-shots
const S = process.env.SHOT_DIR;
test.skip(!S, 'nur für Bildschirmfotos (SHOT_DIR setzen)');

test('Bildschirmfotos', async ({ page }, info) => {
  const ipad = info.project.name.includes('ipad');
  if (ipad) {
    await page.setViewportSize({ width: 810, height: 1080 });
    await openApp(page, '?molekuel=haemoglobin');
    await page.screenshot({ path: `${S}/20-ipad-hoch-haemoglobin.png` });
    await loadCatalog(page, 'L-Milchsäure');
    await page.click('[data-key=mode-split]'); await waitIdle(page);
    await page.screenshot({ path: `${S}/21-ipad-hoch-geteilt.png` });
    await page.setViewportSize({ width: 1080, height: 810 });
    await page.click('[data-key=mode-single]');
    await loadCatalog(page, 'Benzol');
    await page.screenshot({ path: `${S}/22-ipad-quer-benzol.png` });
    return;
  }
  await openApp(page, '?molekuel=benzol');
  await page.screenshot({ path: `${S}/01-benzol-kugel-stab.png` });
  await page.click('.stop:has-text("Stab")'); await page.waitForTimeout(400);
  await page.screenshot({ path: `${S}/02-benzol-stab.png` });
  await page.click('.stop:has-text("Kalotte")'); await page.waitForTimeout(400);
  await page.screenshot({ path: `${S}/03-benzol-kalotte.png` });
  await page.click('.mol-chip'); await page.waitForTimeout(300);
  await page.screenshot({ path: `${S}/04-katalog.png` });
  await page.keyboard.press('Escape');
  await loadCatalog(page, 'Hämoglobin');
  await page.click('[data-key=preset-surface]'); await page.waitForTimeout(4500);
  await page.click('[data-key=tools]');
  await page.screenshot({ path: `${S}/05-haemoglobin-ebenen.png` });
  await page.click('[data-key=panel-close]');
  await loadCatalog(page, 'L-Milchsäure');
  await page.click('[data-key=mode-split]'); await waitIdle(page);
  await page.click('[data-key=tools]'); await page.click('[data-key=tab-transform]');
  await page.click('[data-key=mir-yz]'); await page.waitForTimeout(300);
  await page.screenshot({ path: `${S}/06-geteilt-spiegelung.png` });
  await page.click('[data-key=panel-close]');
  await page.click('[data-key=theme]'); await page.waitForTimeout(300);
  await page.screenshot({ path: `${S}/07-dunkel-geteilt.png` });
  await page.click('[data-key=mode-single]');
  await loadCatalog(page, 'B-DNA');
  await page.click('[data-key=present]'); await page.waitForTimeout(600);
  await page.screenshot({ path: `${S}/08-praesentation-dna.png` });
});
