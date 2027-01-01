import { defineConfig } from '@playwright/test';
// Runs against the built game. Set CHROME to use a browser that is already installed.
const launchOptions = { executablePath: process.env.CHROME };
export default defineConfig({
  testDir: 'e2e', timeout: 60_000, workers: 2, reporter: 'list',
  use: { launchOptions, trace: 'retain-on-failure' },
  projects: [
    { name: 'phone', use: { viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } },
    { name: 'landscape', use: { viewport: { width: 740, height: 360 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, testMatch: /play/ },
    { name: 'tablet', use: { viewport: { width: 820, height: 1180 }, hasTouch: true }, testMatch: /play/ },
    { name: 'desktop', use: { viewport: { width: 1280, height: 800 } }, testMatch: /play/ },
  ],
});
