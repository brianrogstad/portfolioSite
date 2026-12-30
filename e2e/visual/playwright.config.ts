import { defineConfig, devices } from '@playwright/test';

// Screenshot comparison of every page at phone, tablet and desktop widths, in
// light and dark. Kept out of the main e2e run (and so out of CI): the pictures
// are recorded on a Mac, and another system draws text differently.
//
//   npm run visual          build, then compare against the recorded pictures
//
// Looked at: every page at rest. Not looked at: hover, focus and open menus,
// what is inside photos and videos (flat grey here), and the paper grain.
// The pictures belong to one Chromium and one macOS: after a Playwright or
// system upgrade moves text by a pixel, record them again.
//   npm run visual:update   build, then record them again (after a change you
//                           meant to make; look at the new pictures first)
const PORT = Number(process.env['VISUAL_PORT'] || 4310);

export default defineConfig({
  testDir: '.',
  fullyParallel: true,
  workers: 4,
  retries: 0,
  forbidOnly: !!process.env['CI'],
  reporter: 'list',
  outputDir: '../../test-results/visual',
  timeout: 90_000,
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://localhost:${PORT}`,
    deviceScaleFactor: 1,
    // Without these, now and then a rounded corner or a late picture comes out
    // differently on the same build.
    launchOptions: {
      args: [
        '--disable-gpu',
        '--disable-partial-raster',
        '--disable-skia-runtime-opts',
        '--num-raster-threads=1',
        '--disable-checker-imaging',
        '--run-all-compositor-stages-before-draw',
        '--force-color-profile=srgb',
      ],
    },
  },
  webServer: {
    command: 'node ../../scripts/serve-pages-static.mjs',
    env: { PORT: String(PORT) },
    url: `http://localhost:${PORT}/`,
    // Never compare against a server somebody left running on an old build.
    reuseExistingServer: false,
  },
});
