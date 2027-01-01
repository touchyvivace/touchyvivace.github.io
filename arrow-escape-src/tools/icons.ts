// Draws the app icons and writes them to public/icons. Needs a Chromium that Playwright can start.
import fs from 'node:fs';
import { chromium } from '@playwright/test';
const arrow = (d: string, head: string, c: string, e: string) => `<g stroke-linejoin="round" stroke-linecap="round"><path d="${d}" fill="none" stroke="${e}" stroke-width="66"/><path d="${head}" fill="${e}" stroke="${e}" stroke-width="38"/><path d="${d}" fill="none" stroke="${c}" stroke-width="46"/><path d="${head}" fill="${c}" stroke="${c}" stroke-width="20"/></g>`;
// A corner of a board: three arrows on a 3 by 3 grid, drawn on a 512 canvas.
const art = arrow('M152 360V196a44 44 0 0 1 44-44h10', 'M212 106l74 46-74 46z', '#FF6B6B', '#8f2f3a')
  + arrow('M256 360V300', 'M210 296l46-70 46 70z', '#20C997', '#0e6b50')
  + arrow('M360 360V220', 'M314 214l46-74 46 74z', '#4263EB', '#22348c');
const sign = (s: number) => { const q = (512 - s) / 2; return `<rect x="${q}" y="${q}" width="${s}" height="${s}" rx="${s * 0.21}" fill="#FFC61A"/><rect x="${q + s * 0.065}" y="${q + s * 0.065}" width="${s * 0.87}" height="${s * 0.87}" rx="${s * 0.15}" fill="#fff"/>`; };
const wrap = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${body}</svg>`;
const scaled = (k: number) => `<g transform="translate(256 256) scale(${k}) translate(-262 -250)">${art}</g>`;
const any = wrap(sign(500) + scaled(1.04));
// Maskable: colour to the edges, and everything that matters inside the middle 80 percent.
const full = (k: number) => wrap(`<rect width="512" height="512" fill="#FFC61A"/><rect x="34" y="34" width="444" height="444" rx="96" fill="#fff"/>${scaled(k)}`);
const mask = wrap(`<rect width="512" height="512" fill="#FFC61A"/><circle cx="256" cy="256" r="226" fill="#fff"/>${scaled(0.88)}`);
const out = new URL('../public/icons/', import.meta.url).pathname;
fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(out + 'icon.svg', any);
const b = await chromium.launch({ executablePath: process.env.CHROME });
for (const [name, svg, size] of [['icon-192', any, 192], ['icon-512', any, 512], ['maskable-192', mask, 192], ['maskable-512', mask, 512], ['apple-touch-icon', full(1), 180], ['favicon-48', any, 48]] as const) {
  const p = await b.newPage({ viewport: { width: size, height: size } });
  await p.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
  await p.screenshot({ path: `${out}${name}.png`, omitBackground: true }); await p.close();
}
await b.close();
