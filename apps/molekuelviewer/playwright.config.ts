import { defineConfig, devices } from '@playwright/test';

// Browser-Tests gegen den gebauten Stand (dist/molekuelviewer), ausgeliefert aus einem tiefen
// Unterverzeichnis, um relatives Hosting mitzuprüfen.
// Chromium: lokal installiertes Chrome (CHROME_PATH) oder Playwright-Chromium.
// Firefox und WebKit laufen nur, wenn die Playwright-Browser installiert sind (PW_ALL_BROWSERS=1).
const chrome = process.env.CHROME_PATH ?? (process.platform === 'linux' ? '/usr/bin/google-chrome' : undefined);
const gl = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--js-flags=--expose-gc'];
export const BASE = 'http://127.0.0.1:4176/schule/chemie/molekuele/';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 120_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list'], ['json', { outputFile: 'test-results/e2e.json' }]],
  use: { baseURL: BASE, trace: 'off', screenshot: 'only-on-failure', acceptDownloads: true },
  webServer: { command: 'node scripts/serve.mjs dist/molekuelviewer 4176 /schule/chemie/molekuele/', url: BASE, reuseExistingServer: true, timeout: 20_000 },
  projects: [
    { name: 'chromium-desktop', use: { browserName: 'chromium', viewport: { width: 1440, height: 900 }, launchOptions: { executablePath: chrome, args: gl } } },
    { name: 'chromium-ipad', testMatch: /touch|layout/, use: { browserName: 'chromium', viewport: { width: 1080, height: 810 }, deviceScaleFactor: 2, hasTouch: true, launchOptions: { executablePath: chrome, args: gl } } },
    ...(process.env.PW_ALL_BROWSERS ? [
      { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
      { name: 'webkit', use: { ...devices['Desktop Safari'] } },
      { name: 'webkit-ipad', use: { ...devices['iPad (gen 7) landscape'] } },
    ] : []),
  ],
});
