// Takes the pictures shown in install dialogs. Run while "npm run preview" is running, then build again.
import { chromium } from '@playwright/test';
const b = await chromium.launch({ executablePath: process.env.CHROME }), out = new URL('../public/screenshots/', import.meta.url).pathname;
async function shot(name: string, width: number, height: number, scale: number, dark: boolean, level?: number) {
  const c = await b.newContext({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light' }), p = await c.newPage();
  await p.goto('http://localhost:4173/arrow-escape/'); await p.waitForSelector('html[data-ready]', { state: 'attached' });
  if (level) {
    await p.evaluate(() => { const d = window.__arrow.store.data; d.openAll = true; d.seen = { locks: true, plates: true, twins: true }; });
    await p.click('#menu [data-do=map]'); await p.click(`[data-route="${Math.floor((level - 1) / 50)}"]`); await p.click(`[data-level="${level}"]`);
  }
  await p.waitForTimeout(1200); await p.screenshot({ path: `${out}${name}.png` }); await c.close();
}
await shot('home', 390, 760, 2, false); await shot('puzzle', 390, 760, 2, false, 523); await shot('wide', 1280, 800, 1, true, 1077);
await b.close();
