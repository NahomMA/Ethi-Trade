import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/browser',
  /** Each page renders the particle scene in software, so more would starve one another. */
  workers: 2,
  outputDir: '../.cache/playwright',
  timeout: 45_000,
  fullyParallel: true,
  use: { baseURL: 'http://localhost:5199', viewport: { width: 1000, height: 640 } },
  webServer: { command: 'npx vite --port 5199 --strictPort', url: 'http://localhost:5199', reuseExistingServer: true },
  projects: [
    {
      name: 'chromium',
      use: { browserName: 'chromium', launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } },
    },
    { name: 'firefox', use: { browserName: 'firefox' } },
  ],
});
