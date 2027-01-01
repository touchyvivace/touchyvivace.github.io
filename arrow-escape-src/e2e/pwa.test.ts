import fs from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { serve } from './serve.ts'; import { cached, finish, left, ready, sendOne, start } from './help.ts';
let s: Awaited<ReturnType<typeof serve>>;
test.beforeEach(async () => { s = await serve(); }); test.afterEach(() => s.stop());
const build = (page: Page) => page.evaluate(() => document.body.dataset.build ?? 'first');
const update = (page: Page) => page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration())!.update(); });

test('Chrome finds nothing missing for installation', async ({ page, context }) => {
  await start(page, s.url); await cached(page);
  const c = await context.newCDPSession(page), m = await c.send('Page.getAppManifest'); expect(m.errors).toEqual([]);
  const e = (await c.send('Page.getInstallabilityErrors')).installabilityErrors.map(x => x.errorId).filter(x => x !== 'in-incognito'); expect(e).toEqual([]);
  const j = JSON.parse(m.data!); for (const i of [...j.icons, ...j.screenshots]) expect((await page.request.get(new URL(i.src, s.url).href)).ok()).toBe(true);
});
test('after one visit the whole game works with no server at all', async ({ page, context }) => {
  await start(page, s.url); await cached(page); s.stop(); await context.setOffline(true);
  await page.reload(); await ready(page);
  await page.click('[data-do=settings]'); await page.click('#set-openAll'); await page.click('[data-do=close]');
  await page.click('#menu [data-do=map]'); await page.click('[data-route="29"]'); await page.click('[data-level="1499"]');
  await page.click('[data-do=hint]'); expect(await page.evaluate(() => window.__arrow.stage.hint)).not.toBeNull();
  await finish(page); await page.click('#card [data-do=home]');
  await page.click('[data-do=daily]'); await finish(page); await page.click('#card [data-do=home]');
  await page.click('[data-do=freeplay]'); await page.click('[data-free="60"]'); await finish(page);
  expect(await page.evaluate(() => document.fonts.check('900 20px Overpass'))).toBe(true);
  await page.goto(s.url + '?go=continue'); await ready(page); await expect(page.locator('#play')).toBeVisible(); // a home-screen shortcut
  expect(await page.evaluate(() => window.__arrow.store.cleared)).toBe(1);
});
test('losing the connection mid-puzzle changes nothing', async ({ page, context }) => {
  await start(page, s.url); await cached(page); await page.click('#go'); await sendOne(page); const n = await left(page);
  await context.setOffline(true); await sendOne(page); await context.setOffline(false); expect(await left(page)).toBe(n - 1); await finish(page);
});
test('an update waits for the level to end and keeps everything', async ({ page }) => {
  await start(page, s.url); await cached(page); await page.click('#go'); await sendOne(page); const n = await left(page);
  s.release('second'); await update(page);
  await expect(page.locator('#update')).toBeVisible(); await expect(page.locator('#ulater')).toHaveText('After this level');
  await page.click('#ulater'); await page.waitForTimeout(700);
  expect(await build(page)).toBe('first'); expect(await left(page)).toBe(n); // no reload during the puzzle
  await finish(page); await page.click('[data-do=next]');
  await page.waitForSelector('body[data-build=second]', { state: 'attached' }); await ready(page);
  await expect(page.locator('#lname')).toHaveText('Level 2'); expect(await page.evaluate(() => window.__arrow.store.star(1))).toBe(3);
});
test('updating at once comes back to the same board', async ({ page }) => {
  await start(page, s.url); await cached(page); await page.click('#go'); await sendOne(page); await sendOne(page); const n = await left(page);
  s.release('second'); await update(page); await page.click('[data-do=updatenow]');
  await page.waitForSelector('body[data-build=second]', { state: 'attached' }); await ready(page);
  await expect(page.locator('#play')).toBeVisible(); expect(await left(page)).toBe(n);
});
test('a second tab is never reloaded by an update in the first', async ({ page, context }) => {
  test.setTimeout(90_000);
  await start(page, s.url); await cached(page); await page.click('#go'); await sendOne(page); const n = await left(page);
  const other = await context.newPage(); await start(other, s.url); await cached(other);
  s.release('second'); await update(other); await other.click('[data-do=updatenow]');
  // Chrome decides when to hand over, and with two tabs it sometimes holds on. Either it switches, or the player is told.
  const switched = await Promise.race([other.waitForSelector('body[data-build=second]', { state: 'attached', timeout: 45_000 }).then(() => true), other.waitForFunction(() => document.getElementById('toast')!.textContent!.includes('next time'), null, { timeout: 45_000 }).then(() => false)]);
  await page.bringToFront(); await page.waitForTimeout(600); expect(await build(page)).toBe('first'); expect(await left(page)).toBe(n);
  await finish(page); await page.click('[data-do=next]');
  if (switched) await page.waitForSelector('body[data-build=second]', { state: 'attached' });
  await ready(page); await expect(page.locator('#lname')).toHaveText('Level 2'); expect(await page.evaluate(() => window.__arrow.store.star(1))).toBe(3);
});
test('if the browser is slow to hand over, play goes on and the update lands later', async ({ page }) => {
  await start(page, s.url); await cached(page); await page.click('#go'); s.release('second'); await update(page); await page.click('#ulater');
  await page.evaluate(() => { const P = ServiceWorker.prototype, real = P.postMessage; P.postMessage = () => {}; (window as never as { mend: () => void }).mend = () => { P.postMessage = real; }; });
  await finish(page); await page.click('[data-do=next]'); await expect(page.locator('#lname')).toHaveText('Level 2', { timeout: 8000 }); expect(await build(page)).toBe('first');
  await page.evaluate(() => (window as never as { mend: () => void }).mend());
  await finish(page); await page.click('[data-do=next]'); await page.waitForSelector('body[data-build=second]', { state: 'attached' }); await ready(page);
  await expect(page.locator('#lname')).toHaveText('Level 3'); expect(await page.evaluate(() => window.__arrow.store.total)).toBe(6);
});
test('the old site’s save is carried over', async ({ page }) => {
  await page.addInitScript(() => { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', '1'); localStorage.setItem('arrow-escape.save.v1', JSON.stringify({ v: 1, t: 9, stars: '333' + '0'.repeat(1497), hints: 8 })); } });
  await start(page, s.url); await expect(page.locator('#go')).toHaveText('Play level 4'); await page.reload(); await ready(page); await expect(page.locator('#tstars')).toHaveText('9');
});
test('a backup file goes out and comes back', async ({ page }) => {
  await start(page, s.url); await page.click('#go'); await finish(page); await page.click('#card [data-do=home]');
  await page.click('[data-do=settings]'); await page.click('[data-do=backup]');
  const [d] = await Promise.all([page.waitForEvent('download'), page.click('[data-do=export]')]), file = await d.path(); expect(JSON.parse(fs.readFileSync(file, 'utf8')).levels).toHaveLength(1);
  await page.click('[data-do=askreset]'); await page.click('[data-do=reset]'); await expect(page.locator('#tstars')).toHaveText('0');
  await page.setInputFiles('#pickfile', file); await expect(page.locator('#tstars')).toHaveText('3');
  await page.setInputFiles('#pickfile', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"nope":1}') }); await expect(page.locator('#toast')).toContainText('isn’t an Arrow Escape backup'); await expect(page.locator('#tstars')).toHaveText('3');
});
test('nothing is drawn while idle or in the background', async ({ page }) => {
  await start(page, s.url); await page.click('#go'); await page.waitForTimeout(1200);
  const frames = () => page.evaluate(async () => { const st = window.__arrow.stage, f = st.frame; let n = 0; st.frame = t => { n++; f(t); }; await new Promise(r => setTimeout(r, 500)); st.frame = f; return n; });
  expect(await frames()).toBe(0);
  await page.click('[data-do=hint]'); expect(await frames()).toBeGreaterThan(3);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  expect(await frames()).toBe(0);
});
