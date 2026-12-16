import { defineConfig, devices } from '@playwright/test';

const gl = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const executablePath = process.env.CHROME_PATH;

export default defineConfig({
  testDir: 'tests/embed',
  outputDir: 'test-results/embed',
  timeout: 45_000,
  expect: { timeout: 8_000 },
  workers: 1,
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:4178', screenshot: 'only-on-failure' },
  webServer: {
    command: 'node tests/embed/serve-package.mjs',
    url: 'http://127.0.0.1:4178/fixture.html',
    timeout: 15_000,
  },
  projects: [
    { name: 'chromium', testMatch: '**/viewer.spec.ts', use: { ...devices['Desktop Chrome'], launchOptions: { executablePath, args: gl } } },
    {
      name: 'chromium-ipad',
      testMatch: '**/touch.spec.ts',
      use: { ...devices['iPad (gen 7) landscape'], defaultBrowserType: 'chromium', launchOptions: { executablePath, args: gl } },
    },
    ...(process.env.PW_ALL_BROWSERS ? [
      { name: 'firefox', testMatch: '**/viewer.spec.ts', use: { ...devices['Desktop Firefox'], launchOptions: { firefoxUserPrefs: { 'webgl.force-enabled': true } } } },
      { name: 'webkit', testMatch: '**/viewer.spec.ts', use: { ...devices['Desktop Safari'] } },
    ] : []),
  ],
});
