// Service worker, updates and installation.
// Updates never reload by themselves: a new version waits until the player says so.
interface InstallPrompt extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }
let reg: ServiceWorkerRegistration | null = null, ask: InstallPrompt | null = null;
let switching: (() => void) | null = null; // set while the player is waiting for an update they asked for
export const pwa = {
  /** A newer version is downloaded and waiting. */
  waiting: false,
  /** Another tab switched version; this page is still running the old one. */
  stale: false,
  onupdate: () => {}, oninstall: () => {}, onready: () => {},
} as { waiting: boolean; stale: boolean; onupdate: () => void; oninstall: () => void; onready: () => void };
export const standalone = () => matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || (navigator as { standalone?: boolean }).standalone === true;
const ua = navigator.userAgent;
export const isIOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
export const canPrompt = () => ask !== null;
export const canInstall = () => !standalone() && (ask !== null || isIOS);

addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e as InstallPrompt; pwa.oninstall(); });
addEventListener('appinstalled', () => { ask = null; pwa.oninstall(); });
export async function install(): Promise<boolean> {
  if (!ask) return false;
  const a = ask; ask = null;
  await a.prompt(); const { outcome } = await a.userChoice; pwa.oninstall();
  return outcome === 'accepted';
}

// Listen from the very start: a handover can land while the page is still loading.
const first = 'serviceWorker' in navigator && !navigator.serviceWorker.controller;
let installed = !first;
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('controllerchange', () => {
  if (!installed) { installed = true; return; } // the very first install taking charge, not an update
  pwa.waiting = false; pwa.stale = true;
  if (switching) switching(); else pwa.onupdate();
});
export async function startWorker() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;
  try {
    reg = await navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js', { scope: import.meta.env.BASE_URL, updateViaCache: 'none' });
  } catch { return; } // the game still works, just not offline
  const found = () => { if (reg?.waiting && navigator.serviceWorker.controller) { pwa.waiting = true; pwa.onupdate(); } };
  const follow = (w: ServiceWorker | null) => w?.addEventListener('statechange', () => {
    if (w.state === 'installed') found();
    if (w.state === 'activated' && first) { pwa.onready(); }
  });
  found(); follow(reg.installing);
  reg.addEventListener('updatefound', () => follow(reg!.installing));
  setInterval(checkForUpdate, 60 * 60 * 1000);
  addEventListener('online', checkForUpdate);
}
let checked = Date.now();
export function checkForUpdate() {
  if (!reg || document.hidden || !navigator.onLine || Date.now() - checked < 60_000) return;
  checked = Date.now(); reg.update().catch(() => {});
}
/**
 * Hands over to the waiting version, then saves and reloads. The browser may take a few seconds
 * over it, for example while another tab is open. Reloading before it is done would only bring the
 * old version back, so after `patience` ms this resolves without reloading and the game goes on;
 * `stale` is then set once the handover does happen.
 */
export async function applyUpdate(save: () => Promise<void>, patience: number): Promise<void> {
  if (!pwa.stale && reg?.waiting) {
    const done = new Promise<boolean>(ok => { switching = () => ok(true); setTimeout(() => ok(false), patience); });
    const nudge = () => reg?.waiting?.postMessage({ type: 'SKIP_WAITING' });
    nudge(); const again = setInterval(nudge, 1000); // a worker that was just starting up can miss the first one
    const handed = await done; clearInterval(again); switching = null;
    if (!handed) return;
  }
  await save(); location.reload();
  await new Promise(() => {}); // the page is going away
}
/** Ask the browser not to clear the save when space runs low. */
export async function protectStorage() { try { if (!(await navigator.storage?.persisted?.())) await navigator.storage?.persist?.(); } catch { /* optional */ } }
