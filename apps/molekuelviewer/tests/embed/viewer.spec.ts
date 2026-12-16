import { test, expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { canvasInFrame, direct, expectMotion, expectStill, frameImage, inFrame, moleculeCaption, nextFrames, openFrame } from './helpers';

type TestWindow = Window & { testContexts: number };

async function trackContexts(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const testWindow = window as unknown as TestWindow;
    const implementation = HTMLCanvasElement.prototype.getContext;
    const contexts = new WeakSet<HTMLCanvasElement>();
    testWindow.testContexts = 0;
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value(this: HTMLCanvasElement, type: string, ...args: unknown[]) {
        const context = Reflect.apply(implementation, this, [type, ...args]);
        if (context && (type === 'webgl' || type === 'webgl2') && !contexts.has(this)) {
          contexts.add(this);
          testWindow.testContexts++;
        }
        return context;
      },
    });
  });
}

async function renderedColors(canvas: Locator): Promise<Record<string, number>> {
  return canvas.evaluate((source: HTMLCanvasElement) => {
    const copy = document.createElement('canvas');
    [copy.width, copy.height] = [source.width, source.height];
    const ctx = copy.getContext('2d')!;
    ctx.drawImage(source, 0, 0);
    const pixels = ctx.getImageData(0, 0, copy.width, copy.height).data;
    const counts = { green: 0, blue: 0, violet: 0, orange: 0, edge: 0 };
    for (let i = 0; i < pixels.length; i += 4) {
      const [r, g, b, a] = pixels.subarray(i, i + 4);
      if (a < 230) continue;
      if (g > r + 12 && g > b + 20) counts.green++;
      if (b > r + 25 && g > r + 20) counts.blue++;
      if (b > g + 22 && r > g + 8) counts.violet++;
      if (r > g + 25 && g > b + 8) counts.orange++;
      const x = (i / 4) % copy.width, y = Math.floor(i / 4 / copy.width);
      if (x < 3 || y < 3 || x >= copy.width - 3 || y >= copy.height - 3) counts.edge++;
    }
    return counts;
  });
}

function imageSample(canvas: Locator): Promise<number[]> {
  return canvas.evaluate((source: HTMLCanvasElement) => {
    const copy = document.createElement('canvas');
    [copy.width, copy.height] = [32, 24];
    const ctx = copy.getContext('2d')!;
    ctx.drawImage(source, 0, 0, copy.width, copy.height);
    return Array.from(ctx.getImageData(0, 0, copy.width, copy.height).data);
  });
}

async function expectSameView(canvas: Locator, reference: number[]): Promise<void> {
  // Der Farb- und Geometriepuffer darf durch GPU-Rundungen subpixelweise abweichen.
  await expect.poll(async () => {
    const actual = await imageSample(canvas);
    return actual.reduce((sum, channel, index) => sum + Math.abs(channel - reference[index]), 0) / actual.length;
  }).toBeLessThan(1.5);
}

test('entpacktes ZIP läuft in einem tiefen Unterverzeichnis und rendert vier Ketten', async ({ page }) => {
  const pageErrors: Error[] = [];
  page.on('pageerror', (error) => pageErrors.push(error));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(direct);
  await expect(page.getByText(moleculeCaption)).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Bänder' })).toBeChecked();
  const canvas = page.locator('canvas');
  await expect.poll(async () => (await renderedColors(canvas)).green).toBeGreaterThan(150);
  const colors = await renderedColors(canvas);
  for (const color of ['blue', 'violet', 'orange']) expect(colors[color]).toBeGreaterThan(150);
  expect(colors.edge).toBe(0);
  expect(pageErrors).toEqual([]);
});

test('Modellwechsel zeichnet andere Geometrie in derselben Ansicht; Reset stellt die Kamera wieder her', async ({ page }) => {
  await trackContexts(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openFrame(page);
  const frame = inFrame(page);
  const canvas = canvasInFrame(page);
  await nextFrames(canvas);
  const home = await frameImage(canvas);
  const homeView = await imageSample(canvas);
  const box = (await canvas.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 95, y + 30, { steps: 10 });
  await page.mouse.up();
  await expectMotion(canvas, home);
  const rotated = await frameImage(canvas);
  await page.mouse.wheel(0, -180);
  await expectMotion(canvas, rotated);
  await nextFrames(canvas);
  const moved = await frameImage(canvas);
  const movedView = await imageSample(canvas);

  for (let i = 0; i < 3; i++) {
    await frame.getByText('Kugel-Stab', { exact: true }).click();
    await expectMotion(canvas, moved);
    await frame.getByText('Bänder', { exact: true }).click();
    await expectSameView(canvas, movedView);
  }
  expect(await canvas.evaluate(() => (window as TestWindow).testContexts)).toBe(1);

  await frame.getByText('Kugel-Stab', { exact: true }).click();
  await frame.getByRole('button', { name: 'Ansicht zurücksetzen' }).click();
  await expect(frame.getByRole('radio', { name: 'Kugel-Stab' })).toBeChecked();
  await frame.getByText('Bänder', { exact: true }).click();
  await expectSameView(canvas, homeView);

  await page.mouse.move(10, box.y + box.height + 80);
  await page.mouse.wheel(0, 600);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(50);
  await page.evaluate(() => scrollTo(0, 0));
  await page.setViewportSize({ width: 320, height: 900 });
  await expect.poll(() => canvas.evaluate((element) => element.clientWidth)).toBeLessThan(320);
  await frame.getByRole('button', { name: 'Ansicht zurücksetzen' }).click();
  await expect.poll(async () => (await renderedColors(canvas)).green).toBeGreaterThan(150);
  expect((await renderedColors(canvas)).edge).toBe(0);
  expect(await canvas.evaluate(() => (window as TestWindow).testContexts)).toBe(1);
});

test('Rotation startet, stoppt und pausiert außerhalb des sichtbaren Bereichs', async ({ page }) => {
  await openFrame(page);
  const spin = inFrame(page).getByRole('switch', { name: 'Rotation' });
  const canvas = canvasInFrame(page);
  await expect(spin).toBeChecked();
  await expectMotion(canvas, await frameImage(canvas));
  await spin.click();
  await expect(spin).not.toBeChecked();
  await expectStill(canvas);
  await spin.click();
  await expectMotion(canvas, await frameImage(canvas));

  await page.evaluate(() => scrollTo(0, 1000));
  await expect(canvas).not.toBeInViewport();
  await expectStill(canvas);
  const stopped = await frameImage(canvas);
  await page.evaluate(() => scrollTo(0, 0));
  await expectMotion(canvas, stopped);

  await spin.click();
  await page.evaluate(() => scrollTo(0, 1000));
  await expect(canvas).not.toBeInViewport();
  await page.evaluate(() => scrollTo(0, 0));
  await expectStill(canvas);
});

test('reduzierte Bewegung, sichtbarer Tastaturfokus und native Modellwahl', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openFrame(page);
  const frame = inFrame(page);
  const canvas = canvasInFrame(page);
  const reset = frame.getByRole('button', { name: 'Ansicht zurücksetzen' });
  const spin = frame.getByRole('switch', { name: 'Rotation' });
  await expect(spin).not.toBeChecked();
  await expectStill(canvas);
  await reset.focus();
  await page.keyboard.press('Tab');
  await expect(spin).toBeFocused();
  expect(await spin.evaluate((element) => getComputedStyle(element).outlineStyle)).toBe('solid');
  await page.keyboard.press('Space');
  await expect(spin).toBeChecked();
  await expectMotion(canvas, await frameImage(canvas));
  await page.keyboard.press('Space');
  await page.keyboard.press('Tab');
  await expect(frame.getByRole('radio', { name: 'Bänder' })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(frame.getByRole('radio', { name: 'Kugel-Stab' })).toBeChecked();
});

for (const width of [320, 500, 800]) {
  test(`Joomla-Snippet bei ${width} px ohne interne Scrollbalken oder abgeschnittene Controls`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openFrame(page);
    const frame = inFrame(page);
    const bounds = await frame.locator('html').evaluate((html) => ({
      width: html.clientWidth, height: html.clientHeight,
      scrollW: html.scrollWidth, scrollH: html.scrollHeight,
    }));
    expect(bounds.width).toBe(width);
    expect(bounds.scrollW).toBe(bounds.width);
    expect(bounds.scrollH).toBe(bounds.height);
    for (const item of await frame.locator('button, label').all()) {
      const rect = await item.evaluate((element) => element.getBoundingClientRect().toJSON());
      expect(rect.width).toBeGreaterThanOrEqual(44);
      expect(rect.height).toBeGreaterThanOrEqual(44);
      expect(rect.x + rect.width).toBeLessThanOrEqual(width);
      expect(rect.y + rect.height).toBeLessThan(bounds.height);
    }
    await expect(frame.getByText(moleculeCaption)).toBeInViewport();
    await expect(frame.getByText('SiVex Molecular Viewer')).toBeInViewport();
    await expect.poll(async () => (await renderedColors(canvasInFrame(page))).green).toBeGreaterThan(150);
    expect((await renderedColors(canvasInFrame(page))).edge).toBe(0);
    await frame.getByText('Kugel-Stab', { exact: true }).click();
    await expect(frame.getByRole('radio', { name: 'Kugel-Stab' })).toBeChecked();
  });
}

test('außerhalb der runden Rahmenecken ist der Hintergrund der einbettenden Seite zu sehen', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openFrame(page);
  await page.evaluate(() => { document.body.style.background = 'rgb(200, 30, 90)'; });
  const shot = (await page.locator('iframe').screenshot()).toString('base64');
  const corners = await page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const copy = document.createElement('canvas');
    [copy.width, copy.height] = [image.width, image.height];
    const ctx = copy.getContext('2d')!;
    ctx.drawImage(image, 0, 0);
    const [right, bottom] = [copy.width - 2, copy.height - 2];
    return [[1, 1], [right, 1], [1, bottom], [right, bottom]]
      .map(([x, y]) => Array.from(ctx.getImageData(x, y, 1, 1).data.subarray(0, 3)));
  }, shot);
  expect(corners).toEqual(Array(4).fill([200, 30, 90]));
});

test('Request-Logging blockiert Fremdhosts; keine Cookies, kein Storage und keine Diagnose-API', async ({ page, context, baseURL }) => {
  const external: string[] = [];
  const requests: string[] = [];
  const origin = new URL(baseURL!).origin;
  page.on('request', (request) => requests.push(request.url()));
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === origin) await route.continue();
    else {
      external.push(url.href);
      await route.abort();
    }
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openFrame(page);
  const frame = inFrame(page);
  await frame.getByText('Kugel-Stab', { exact: true }).click();
  await frame.getByText('Bänder', { exact: true }).click();
  await frame.getByRole('switch', { name: 'Rotation' }).click();
  await frame.getByRole('button', { name: 'Ansicht zurücksetzen' }).click();
  expect(external).toEqual([]);
  expect(requests.every((url) => new URL(url).origin === origin)).toBeTruthy();
  expect(requests.filter((url) => url.endsWith('/molecules/1a3n.cif.js'))).toHaveLength(1);
  expect(await context.cookies()).toEqual([]);
  expect(await frame.locator('body').evaluate(async () => ({
    cookies: document.cookie,
    local: localStorage.length,
    session: sessionStorage.length,
    databases: indexedDB.databases ? (await indexedDB.databases()).length : 0,
    caches: 'caches' in window ? (await caches.keys()).length : 0,
    debug: 'sivexViewer' in window,
  }))).toEqual({ cookies: '', local: 0, session: 0, databases: 0, caches: 0, debug: false });
});

test('fehlendes WebGL erhält eine deutsche Meldung', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value(this: HTMLCanvasElement, type: string, ...args: unknown[]) {
        return type.includes('webgl') ? null : Reflect.apply(original, this, [type, ...args]);
      },
    });
  });
  await page.goto(direct);
  await expect(page.getByRole('status')).toContainText('benötigt WebGL');
  await expect(page.getByRole('button', { name: 'Ansicht zurücksetzen' })).toBeDisabled();
});

for (const invalid of ['fehlt', 'ist beschädigt']) {
  test(`lokale Moleküldatei ${invalid}`, async ({ page }) => {
    await page.route('**/molecules/1a3n.cif.js', (route) => invalid === 'fehlt'
      ? route.fulfill({ status: 404 })
      : route.fulfill({ contentType: 'text/javascript', body: 'window.__SIVEX_MOLECULE__("1a3n.cif", "data_broken");' }));
    await page.goto(direct);
    await expect(page.getByRole('status')).toContainText('Molekülstruktur konnte nicht geladen werden');
    await expect(page.locator('canvas')).toHaveCount(0);
  });
}

test('Kontextverlust zeigt eine Erklärung und gibt die Ansicht frei', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Kontextverlust wird mit WEBGL_lose_context in Chromium erzwungen.');
  await openFrame(page);
  await canvasInFrame(page).evaluate((element: HTMLCanvasElement) => {
    const gl = element.getContext('webgl2') ?? element.getContext('webgl');
    gl!.getExtension('WEBGL_lose_context')!.loseContext();
  });
  await expect(inFrame(page).getByRole('status')).toContainText('3D-Ansicht wurde unterbrochen');
  await expect(canvasInFrame(page)).toHaveCount(0);
});

test('entferntes Widget gibt seinen WebGL-Kontext frei', async ({ page }) => {
  await openFrame(page);
  await inFrame(page).locator('#viewer').evaluate((widget) => {
    const canvas = widget.querySelector('canvas')!;
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    (window as Window & { removedContext?: typeof gl }).removedContext = gl;
    widget.remove();
  });
  await expect.poll(() => inFrame(page).locator('body').evaluate(
    () => (window as Window & { removedContext?: WebGLRenderingContext }).removedContext?.isContextLost(),
  )).toBe(true);
});

test('Screenshots für die Übergabe aus dem tatsächlichen Web-ZIP', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium' || !process.env.EMBED_SCREENSHOTS, 'Optionaler Screenshot-Lauf.');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [width, label] of [[800, 'desktop'], [320, 'schmal']] as const) {
    await page.setViewportSize({ width, height: 900 });
    await openFrame(page);
    const frame = inFrame(page);
    const canvas = canvasInFrame(page);
    await expect.poll(async () => (await renderedColors(canvas)).green).toBeGreaterThan(150);
    await frame.locator('#viewer').screenshot({ path: `docs/screenshots/embed/${label}-baender.png` });
    const ribbons = await frameImage(canvas);
    await frame.getByText('Kugel-Stab', { exact: true }).click();
    await expectMotion(canvas, ribbons);
    await frame.locator('#viewer').screenshot({ path: `docs/screenshots/embed/${label}-kugel-stab.png` });
  }
});
