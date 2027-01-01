// The less-visited cards: settings, awards, backup and installation help. Loaded on demand.
import type { Award } from './awards.ts';
import { today, type Store, store } from './save.ts';
import { canBuzz } from './audio.ts';
import { canPrompt, isIOS, standalone } from './pwa.ts';
const fmt = (n: number) => n.toLocaleString('en-US');

export function settingsCard(): string {
  const d = store.data;
  const row = (k: 'sound' | 'buzz' | 'track' | 'safe' | 'openAll', t: string, s = '') => `<div class="row"><span>${t}${s ? `<small>${s}</small>` : ''}</span><button class="sw" role="switch" id="set-${k}" data-set="${k}" aria-checked="${d[k]}" aria-label="${t}"></button></div>`;
  return `<h2 id="ct">Settings</h2>
    <div class="seg" role="radiogroup" aria-label="Theme">${([['auto', 'Auto'], ['light', 'Day'], ['dark', 'Night']] as const).map(([v, t]) => `<button role="radio" data-theme="${v}" aria-checked="${d.theme === v}">${t}</button>`).join('')}</div>
    ${row('sound', 'Sound')}${canBuzz ? row('buzz', 'Vibration') : ''}${row('track', 'Hold to preview', 'Press and hold an arrow to see its way out')}${row('safe', 'Colour-blind palette', 'Seven arrow colours that stay easy to tell apart')}${row('openAll', 'Open every level', 'Skip ahead to any of the 1,500 levels')}
    <div class="two"><button class="sign" data-do="backup">Backup</button>${document.fullscreenEnabled ? `<button class="sign" data-do="fullscreen">${document.fullscreenElement ? 'Exit full screen' : 'Full screen'}</button>` : ''}${standalone() ? '' : '<button class="sign" data-do="install">Install app</button>'}</div>
    <button class="sign y" data-do="close">Done</button>
    <p style="font-size:14px">Version ${__APP_VERSION__}</p>`;
}
export function awardsCard(s: Store, all: Award[]): string {
  const d = s.data, h = Math.floor(d.seconds / 3600), m = Math.floor((d.seconds % 3600) / 60);
  const nums: [string, string][] = [[fmt(s.total), 'stars'], [fmt(d.boards), 'boards'], [fmt(d.freed), 'arrows freed'], [fmt(d.taps), 'taps'], [fmt(d.flawless), 'flawless'], [h ? `${h}h ${m}m` : `${m}m`, 'played'], [fmt(d.bestStreak), 'best streak'], [fmt(s.dailies.size), 'dailies'], [fmt(d.hintsUsed), 'hints used']];
  return `<h2 id="ct">Awards</h2><p>${s.awards.size} of ${all.length} earned</p>
    <div class="nums">${nums.map(([v, t]) => `<span><b>${v}</b>${t}</span>`).join('')}</div>
    <div class="awards">${all.map(a => { const got = s.awards.has(a.id); return `<div class="${got ? 'got' : ''}"><svg aria-hidden="true"><use href="#star"/></svg><b>${a.name}</b><small>${a.how}. ${got ? 'Earned.' : a.goal > 1 ? `${fmt(Math.min(a.at(s), a.goal))} of ${fmt(a.goal)}, pays ${a.hints} hints.` : `Pays ${a.hints} ${a.hints === 1 ? 'hint' : 'hints'}.`}</small></div>`; }).join('')}</div>
    <button class="sign y" data-do="close">Done</button>`;
}
export const backupCard = (s: Store): string => `<h2 id="ct">Backup</h2>
    <p>Your progress lives on this device only. Save a backup file to move it to another device or to keep it safe.</p>
    <button class="sign y" data-do="export"><span>Save a backup<small>${fmt(s.cleared)} levels, ${fmt(s.total)} stars</small></span></button>
    <button class="sign" data-do="import"><span>Restore a backup<small>Adds to what you have; nothing is lost</small></span></button>
    <button class="txt" data-do="askreset">Erase progress</button><button class="txt" data-do="close">Close</button>`;

/** Shares the file on phones that can, downloads it everywhere else. Returns a message to show. */
export async function saveBackup(s: Store): Promise<string> {
  const name = `arrow-escape-${today()}.json`, file = new File([s.exportText()], name, { type: 'application/json' });
  if (isIOS && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Arrow Escape backup' }); return ''; } catch (e) { if ((e as Error).name === 'AbortError') return ''; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
  return 'Backup saved';
}
export function installCard(): string {
  const ios = `<h3>iPhone and iPad</h3><ol class="steps"><li>Open this page in Safari and tap the Share button, the square with an arrow pointing up.</li><li>Scroll down and tap <b>Add to Home Screen</b>.</li><li>Tap <b>Add</b>, then open Arrow Escape from your Home Screen.</li></ol><p style="text-align:left;font-size:15px">The app keeps its own progress. To bring yours along, save a backup here first and restore it in the app.</p><button class="txt" data-do="backup">Save a backup</button>`;
  const rest = `<h3>Android</h3><ol class="steps"><li>Open this page in Chrome, Edge or Samsung Internet.</li><li>Open the browser menu and tap <b>Install app</b> or <b>Add to Home screen</b>.</li></ol><h3>Computer</h3><ol class="steps"><li>In Chrome or Edge, click the install icon in the address bar.</li><li>In Safari on a Mac, choose <b>File</b>, then <b>Add to Dock</b>.</li></ol>`;
  return `<h2 id="ct">Install the app</h2><p>It opens full size from your home screen and plays without a connection.</p>${canPrompt() ? '<button class="sign y" data-do="install">Install now</button>' : isIOS ? ios : rest}<button class="sign" data-do="close">Close</button>`;
}
