import { expect, test } from '@playwright/test';
import { serve } from './serve.ts'; import { finish, left, sendOne, start } from './help.ts';
let s: Awaited<ReturnType<typeof serve>>, errors: string[];
test.beforeEach(async ({ page }) => { s = await serve(); errors = []; page.on('pageerror', e => errors.push(String(e))); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); });
test.afterEach(() => { s.stop(); expect(errors).toEqual([]); });

test('first levels, a mistake, losing and continuing', async ({ page }) => {
  await start(page, s.url); await page.click('#go');
  for (const n of [1, 2, 3]) { await finish(page); expect(await page.evaluate(k => window.__arrow.store.star(k), n)).toBe(3); await page.click('[data-do=next]'); }
  const p = await page.evaluate(() => { const a = window.__arrow, b = a.G!.b; return a.stage.where([...b.gone.keys()].find(i => b.blocker(i)?.type === 'hit')!); });
  for (let i = 0; i < 3; i++) { await page.mouse.click(p.x, p.y); await page.waitForTimeout(800); }
  await page.click('[data-do=rescue]'); await finish(page);
  expect(await page.evaluate(() => window.__arrow.store.star(4))).toBe(1);
});
test('every mechanic, the biggest board, daily and free play', async ({ page }) => {
  await start(page, s.url); await page.evaluate(() => { window.__arrow.store.data.openAll = true; });
  for (const n of [101, 251, 501, 1500]) {
    await page.click('#menu [data-do=map]'); const r = Math.floor((n - 1) / 50);
    if (await page.locator(`#r${r} .plates`).isHidden()) await page.click(`[data-route="${r}"]`);
    await page.click(`[data-level="${n}"]`); await finish(page); await page.click('#card [data-do=home]'); await expect(page.locator('#home')).toBeVisible();
  }
  await page.click('[data-do=daily]'); await finish(page); await page.click('#card [data-do=home]'); await expect(page.locator('#tstreak')).toHaveText('1');
  await page.click('[data-do=freeplay]'); await page.click('[data-free="300"]'); await finish(page);
});
test('controls fit, are big enough and nothing scrolls', async ({ page }) => {
  await start(page, s.url); await page.click('#go');
  const r = await page.evaluate(() => ({ small: [...document.querySelectorAll('#play button')].map(b => b.getBoundingClientRect()).filter(b => b.width < 44 || b.height < 44 || b.left < 0 || b.right > innerWidth || b.bottom > innerHeight).length, over: [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight] }));
  expect(r.small).toBe(0); expect(Math.max(...r.over)).toBeLessThanOrEqual(0);
});
test('holding previews, zooming pans, neither sends an arrow', async ({ page }) => {
  await start(page, s.url); await page.click('#go'); const n = await left(page);
  const p = await page.evaluate(() => window.__arrow.stage.where(window.__arrow.G!.b.freeMoves()[0]));
  await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.waitForTimeout(400); expect(await page.evaluate(() => window.__arrow.stage.peek)).not.toBeNull(); await page.mouse.up();
  await page.click('[data-do=zoom]'); await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.mouse.move(p.x - 70, p.y - 50, { steps: 4 }); await page.mouse.up();
  expect(await left(page)).toBe(n);
});
test('back returns to the menu, and the board resumes', async ({ page }) => {
  await start(page, s.url); await page.click('#go'); await sendOne(page); const n = await left(page);
  await page.goBack(); await expect(page.locator('#home')).toBeVisible(); await expect(page.locator('#go')).toHaveText('Resume level 1');
  await page.click('#go'); expect(await left(page)).toBe(n);
});
