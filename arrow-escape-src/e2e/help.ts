import { expect, type Page } from '@playwright/test';
export async function start(page: Page, url: string) { await page.goto(url); await ready(page); }
export const ready = (page: Page) => page.waitForSelector('html[data-ready]', { state: 'attached' });
export const left = (page: Page) => page.evaluate(() => window.__arrow.G!.b.left);
/** Sends one free arrow with a real tap or click on the canvas. */
export async function sendOne(page: Page) {
  const p = await page.evaluate(() => { const a = window.__arrow, id = a.G!.b.freeMoves()[0]; return a.stage.where(id); });
  await page.mouse.click(p.x, p.y);
}
export async function finish(page: Page) {
  for (let i = 0; i < 120 && (await left(page)) > 0; i++) await sendOne(page);
  expect(await left(page)).toBe(0); await expect(page.locator('#card .win')).toBeVisible();
}
/** Waits until the worker controls the page and every file is stored. */
export const cached = (page: Page) => page.waitForFunction(async () => (await navigator.serviceWorker.ready).active?.state === 'activated' && !!navigator.serviceWorker.controller);
