import { test, expect } from '@playwright/test';
import { canvasInFrame, expectMotion, frameImage, inFrame, openFrame } from './helpers';

test('iPad-Emulation: Ziehen, Pinch und Tippen bedienen den Web-ZIP-Build', async ({ page, context }, info) => {
  test.skip(info.project.name !== 'chromium-ipad', 'Touch-Gesten über Chromium-CDP.');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openFrame(page);
  const canvas = canvasInFrame(page);
  const box = (await canvas.boundingBox())!;
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  const cdp = await context.newCDPSession(page);
  const drag = await frameImage(canvas);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let i = 1; i <= 8; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + i * 10, y: y + i * 3 }] });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expectMotion(canvas, drag);

  const zoom = await frameImage(canvas);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x - 30, y, id: 1 }, { x: x + 30, y, id: 2 }] });
  for (let i = 1; i <= 8; i++) {
    const distance = 30 + i * 8;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - distance, y, id: 1 }, { x: x + distance, y, id: 2 }] });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expectMotion(canvas, zoom);
  await inFrame(page).getByText('Kugel-Stab', { exact: true }).tap();
  await expect(inFrame(page).getByRole('radio', { name: 'Kugel-Stab' })).toBeChecked();
  expect(await page.evaluate(() => scrollY)).toBe(0);
});
