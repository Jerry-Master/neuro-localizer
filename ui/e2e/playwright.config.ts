import { defineConfig, devices } from '@playwright/test'

// E2E user-journey suite (real taps on emulated phones, mouse on desktop) against `vite preview` of a production build
// (base /, as on https://neurospot.es/). One command does everything (build + server + 3 projects): `npm run e2e` (see e2e/README.md).
//   Only one project:  npm run e2e -- --project=webkit-iphone15
// Local Linux boxes missing WebKit system libs: point PW_WEBKIT_LD_LIBRARY_PATH at a dir with them, or PW_WEBKIT_EXECUTABLE at a
// wrapper script that starts WebKit with them. CI needs neither: it runs in the official Playwright image (browsers + libs baked in).
// Chromium: no forced GL flags. Headless Chromium already falls back to software WebGL without a GPU, and forcing
// --use-angle=swiftshader made heavy scenes take ~12 s per frame (canvas checks and taps timed out on Pixel 7).
const CHROMIUM_LAUNCH = process.env.E2E_CHROMIUM_ARGS ? { args: process.env.E2E_CHROMIUM_ARGS.split(' ') } : {}
const PORT = Number(process.env.E2E_PORT ?? 4175)
const CI = !!process.env.CI
// Outputs default to e2e/build/ (git-ignored by the repo's `build/` rule); override with E2E_* for other locations.
const REPORT_DIR = process.env.E2E_REPORT_DIR ?? './build/report'
// The app is built into its own folder (never ui/dist, which other tools may be serving) unless E2E_OUTDIR points at a ready build.
const OUTDIR = process.env.E2E_OUTDIR ?? 'e2e/build/app'
const BUILD = process.env.E2E_OUTDIR ? '' : `npx vite build --logLevel warn --outDir ${OUTDIR} --emptyOutDir && `
const webkitEnv = process.env.PW_WEBKIT_LD_LIBRARY_PATH
  ? { ...(process.env as Record<string, string>), LD_LIBRARY_PATH: process.env.PW_WEBKIT_LD_LIBRARY_PATH }
  : undefined
const webkitExe = process.env.PW_WEBKIT_EXECUTABLE

export default defineConfig({
  testDir: '.',
  testMatch: '**/*.spec.ts',
  testIgnore: '**/_*.spec.ts',   // _name.spec.ts = screenshot/scratch helpers, not part of the suite
  outputDir: process.env.E2E_OUTPUT_DIR ?? './build/test-results',
  globalSetup: './global-setup.ts',
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: Number(process.env.E2E_WORKERS ?? 2),   // CI runs one project per runner (matrix in ci.yml)
  retries: 0,                   // never: a retry would hide intermittent bugs (ghost clicks…); flaky things repeat inside the test
  forbidOnly: CI,
  // E2E_REPORT_DIR: where the HTML + JSON reports go (default e2e/report, ignored build output).
  reporter: [
    ['list'],
    ['html', { outputFolder: REPORT_DIR + '/html', open: 'never' }],
    ['json', { outputFile: REPORT_DIR + '/results.json' }],
  ],
  use: {
    baseURL: `http://127.0.0.1:${PORT}/`,
    locale: 'es-ES',
    timezoneId: 'Europe/Madrid',
    actionTimeout: 15_000,
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `${BUILD}npx vite preview --host 127.0.0.1 --port ${PORT} --strictPort --bypass-lock --outDir ${OUTDIR}`,
    cwd: '..',
    url: `http://127.0.0.1:${PORT}/`,
    // Never reuse a server already on the port: it may serve another checkout/build (parallel QA runs share the box).
    reuseExistingServer: false,
    timeout: 180_000,   // includes the build
  },
  projects: [
    {
      // Jose's device: Safari on iPhone 15 (390×664 visible viewport in Playwright's descriptor, touch, DPR 3).
      name: 'webkit-iphone15',
      use: { ...devices['iPhone 15'], launchOptions: { ...(webkitEnv ? { env: webkitEnv } : {}), ...(webkitExe ? { executablePath: webkitExe } : {}) } },
    },
    {
      name: 'chromium-pixel7',
      use: {
        ...devices['Pixel 7'],
        launchOptions: CHROMIUM_LAUNCH,
      },
    },
    {
      // Desktop: mouse only (no touch). The helpers in fixtures.ts turn tap() into click() here.
      name: 'desktop-chrome',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, launchOptions: CHROMIUM_LAUNCH },
    },
  ],
})
