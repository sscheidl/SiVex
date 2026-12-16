import { expect, type Locator, type Page } from '@playwright/test';

export const direct = '/schule/chemie/modelle/viewer/';
export const iframe = '/fixture.html';
export const moleculeCaption = 'Menschliches Hämoglobin (PDB: 1A3N)';
export const inFrame = (page: Page) => page.frameLocator('iframe');
export const canvasInFrame = (page: Page) => inFrame(page).locator('canvas');

export async function openFrame(page: Page): Promise<void> {
  await page.goto(iframe);
  await expect(inFrame(page).getByRole('button', { name: 'Ansicht zurücksetzen' })).toBeEnabled();
}

/** Der tatsächliche WebGL-Farbpuffer ermöglicht Kameraprüfungen ohne Diagnose-API im öffentlichen Bundle. */
export function frameImage(canvas: Locator): Promise<string> {
  return canvas.evaluate(async (element: HTMLCanvasElement) => {
    const frame = new TextEncoder().encode(element.toDataURL());
    const checksum = await crypto.subtle.digest('SHA-256', frame);
    return Array.from(new Uint8Array(checksum), (byte) => byte.toString(16).padStart(2, '0')).join('');
  });
}

export async function expectMotion(canvas: Locator, previous: string): Promise<void> {
  await expect.poll(() => frameImage(canvas), { intervals: [120, 200, 300] }).not.toBe(previous);
}

export async function expectStill(canvas: Locator): Promise<void> {
  // Vor dem ersten Vergleich den nächsten geplanten Renderdurchlauf abwarten.
  await nextFrames(canvas);
  await expect.poll(async () => {
    const still = await frameImage(canvas);
    await canvas.evaluate(() => new Promise((resolve) => setTimeout(resolve, 350)));
    return (await frameImage(canvas)) === still;
  }).toBe(true);
}

export async function nextFrames(canvas: Locator): Promise<void> {
  await canvas.evaluate(() => new Promise<void>(
    (resolve) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  ));
}
