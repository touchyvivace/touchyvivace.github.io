// Screens, input, rules of play and progression.
import { LEVELS, PER_ROUTE, ROUTES, UNLOCK, Board, makeLevel, freeLevel, solve, mix, type Level } from './engine.ts';
import { seedIndex } from './levels.ts';
import { Stage, SIGNS, type Sign, type Rect } from './stage.ts';
import { store, today, yesterday, type PlayMode, type Run, type Theme } from './save.ts';
import { AWARDS, grantAwards } from './awards.ts';
import { play as sfx, wake, hush, buzz } from './audio.ts';
import { pwa, startWorker, applyUpdate, checkForUpdate, canInstall, canPrompt, install, protectStorage } from './pwa.ts';

type ScreenName = 'home' | 'play' | 'map';
interface Spec { mode: PlayMode; n?: number; day?: string; seed?: number; as?: number; label?: string }
interface Game extends Spec { L: Level; b: Board; sign: Sign; total: number; moves: number[]; mistakes: number; rescued: boolean; hints: number; taps: number; combo: number; time: number; since: number; over: boolean }

const $ = (id: string): HTMLElement => document.getElementById(id)!;
const extras = () => import('./extras.ts'); // settings, awards, backup, install help: fetched only when opened
const NAMES = ['Mill Lane', 'Station Road', 'Harbour Way', 'Orchard Hill', 'Market Street', 'Bridge End', 'Windmill Rise', 'Canal Walk', 'Quarry Road', 'Lighthouse Point', 'Old Town Loop', 'Ferry Crossing', 'Clock Tower Square', 'Pine Ridge', 'Foundry Row', 'Lake Shore Drive', 'Tunnel Approach', 'Viaduct Road', 'Observatory Hill', 'Saltmarsh Causeway', 'Canyon Switchback', 'Aqueduct Way', 'Glacier Pass', 'Desert Mile', 'Cloud Gate', 'Storm Coast Road', 'Summit Spiral', 'Midnight Ring Road', 'The Interchange', 'Last Exit'];
const SCREENS: ScreenName[] = ['home', 'play', 'map'];
const routeOf = (n: number) => Math.floor((n - 1) / PER_ROUTE);
const signOf = (n: number) => SIGNS[routeOf(n) % SIGNS.length];
const fmt = (n: number) => n.toLocaleString('en-US');
const clock = (s: number) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const FREE: [string, number][] = [['Small', 60], ['Medium', 300], ['Large', 800], ['Giant', 1400]];
const MAX_HEARTS = 3;

const cv = $('cv') as HTMLCanvasElement, stage = new Stage(cv);
let screen: ScreenName = 'home', G: Game | null = null, dialog: string | null = null, lastTouch = performance.now();

// ---------- Small helpers ----------
let toastT = 0;
function toast(msg: string, ms = 2600) { $('toast').textContent = msg; $('toast').classList.add('on'); clearTimeout(toastT); toastT = window.setTimeout(() => $('toast').classList.remove('on'), ms); }
const say = (t: string) => { $('say').textContent = t; };
const rectOf = (el: Element): Rect => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };

const night = matchMedia('(prefers-color-scheme: dark)');
function look() {
  const d = store.data, mode = d.theme === 'auto' ? (night.matches ? 'dark' : 'light') : d.theme;
  document.documentElement.dataset.theme = mode;
  document.querySelector('meta[name=theme-color]')!.setAttribute('content', mode === 'dark' ? '#1d1440' : '#62c6ea');
  try { localStorage.setItem('arrow-escape.theme', d.theme); } catch { /* only avoids a flash at start */ }
  stage.setLook(mode, d.safe);
}
night.addEventListener('change', look);

// ---------- Home ----------
let demoT = 0;
function demo() {
  clearTimeout(demoT);
  const n = Math.max(24, Math.min(store.next, 320)) + ((Math.random() * 20) | 0), b = new Board(makeLevel(n, seedIndex(n)));
  stage.load(b, signOf(store.next));
  const step = () => {
    if (screen !== 'home' || document.hidden) return;
    // After a minute untouched the demo stops, to spare the battery.
    if (dialog || performance.now() - lastTouch > 60_000) { demoT = window.setTimeout(step, 1200); return; }
    const f = b.freeMoves();
    if (!f.length) { demoT = window.setTimeout(demo, 1100); return; }
    stage.launch(b.remove(f[(Math.random() * f.length) | 0]));
    demoT = window.setTimeout(step, 750);
  };
  demoT = window.setTimeout(step, 1500);
}
function streakNow() { const d = store.data; return d.dailyLast === today() || d.dailyLast === yesterday() ? d.streak : 0; }
function paintHome() {
  const r = store.runs.get('level');
  $('golabel').textContent = r?.moves.length ? `Resume level ${fmt(r.n!)}` : store.cleared === LEVELS ? `Replay level ${fmt(LEVELS)}` : `Play level ${fmt(store.next)}`;
  $('dailynote').textContent = store.data.dailyLast === today() ? 'Done today' : store.runs.get('daily')?.day === today() ? 'In progress' : 'New today';
  $('mapnote').textContent = `${fmt(store.cleared)} of ${fmt(LEVELS)}`;
  $('tstars').textContent = fmt(store.total); $('tclear').textContent = fmt(store.cleared); $('tstreak').textContent = String(streakNow());
  $('getapp').hidden = !canInstall();
}
function show(name: ScreenName) {
  if (G && screen === 'play' && name !== 'play') { tick(); keepRun(); }
  if (name !== 'home' && !history.state?.deep) history.pushState({ deep: true }, ''); // so the phone's back button returns to the menu
  screen = name; closeDialog();
  for (const s of SCREENS) $(s).hidden = s !== name;
  cv.style.visibility = name === 'map' ? 'hidden' : 'visible';
  cv.tabIndex = name === 'play' ? 0 : -1;
  clearTimeout(demoT);
  if (name === 'home') { G = null; paintHome(); stage.rect = rectOf($('spot')); demo(); }
  if (name === 'map') { G = null; stage.sleep(); paintMap(); }
  offerUpdate();
}
function goHome() { if (leaving('home', goHome)) return; if (history.state?.deep) history.back(); else show('home'); }
addEventListener('popstate', () => {
  if (dialog && dialog !== 'win' && dialog !== 'lose') { closeDialog(); if (screen !== 'home') history.pushState({ deep: true }, ''); return; }
  if (screen !== 'home') show('home');
});

// ---------- Updates ----------
let afterLevel = false, dismissed = false, offerT = 0;
const inPuzzle = () => screen === 'play' && !!G && !G.over;
function offerUpdate() {
  if (!pwa.waiting) $('update').hidden = true; // another tab has already switched
  if (!pwa.waiting || dismissed || dialog) return;
  $('ulater').textContent = inPuzzle() ? 'After this level' : 'Later';
  $('update').hidden = false;
  clearTimeout(offerT);
  if (inPuzzle()) offerT = window.setTimeout(() => putOff(), 15_000); // clears the controls by itself
}
function putOff() { clearTimeout(offerT); dismissed = true; afterLevel = screen === 'play'; $('update').hidden = true; }
/** Reloads into the new version and comes back to `intent`, or to the board if one is being played by then. */
const switchVersion = (intent: string, patience: number) => applyUpdate(async () => {
  tick(); keepRun(); store.save(); await store.settled;
  try { sessionStorage.setItem('arrow-escape.intent', inPuzzle() ? 'run:' + G!.mode : intent); } catch { /* opens at the menu instead */ }
}, patience);
/** Between boards is the one moment an agreed update may happen. If it can't be done quickly, `go` carries on without it. */
let goingOn = false;
function leaving(intent: string, go: () => void): boolean {
  if (goingOn || inPuzzle() || !(pwa.stale || (pwa.waiting && afterLevel))) return false;
  void switchVersion(intent, 2500).then(() => { goingOn = true; go(); goingOn = false; });
  return true;
}
pwa.onupdate = offerUpdate;
pwa.oninstall = () => { $('getapp').hidden = !canInstall(); };
pwa.onready = () => { if (!inPuzzle()) toast('Ready to play offline'); };

// ---------- Level map ----------
let openRoute = -1;
function paintMap(to = routeOf(store.next)) {
  $('routes').innerHTML = Array.from({ length: ROUTES }, (_, i) => {
    const s = SIGNS[i % SIGNS.length], a = i * PER_ROUTE + 1;
    let t = 0; for (let n = 0; n < PER_ROUTE; n++) t += store.star(a + n);
    return `<section class="route" id="r${i}" style="--c:${s.panel};--k:${s.ink};--r:${s.rim}"><button data-route="${i}" aria-expanded="false"><span><h3>${NAMES[i]}</h3><p>Levels ${fmt(a)} to ${fmt(a + PER_ROUTE - 1)}</p></span><b>${t} of ${PER_ROUTE * 3} stars</b></button><div class="plates" hidden></div></section>`;
  }).join('');
  unfold(to); $('r' + to).scrollIntoView({ block: 'start' });
}
function unfold(i: number) {
  for (const e of document.querySelectorAll<HTMLElement>('.plates')) { e.hidden = true; e.innerHTML = ''; e.previousElementSibling!.setAttribute('aria-expanded', 'false'); }
  openRoute = i; if (i < 0) return;
  const at = $('r' + i).querySelector<HTMLElement>('.plates')!, next = store.next;
  at.hidden = false; at.previousElementSibling!.setAttribute('aria-expanded', 'true');
  at.innerHTML = Array.from({ length: PER_ROUTE }, (_, k) => {
    const n = i * PER_ROUTE + k + 1, s = store.star(n), ok = store.data.openAll || s > 0 || n <= next;
    return `<button data-level="${n}" class="${s ? 'done' : ''} ${n === next ? 'now' : ''}" ${ok ? '' : 'disabled'} aria-label="Level ${n}, ${ok ? s + ' stars' : 'closed'}">${n}<span class="pip">${s ? [1, 2, 3].map(q => `<i class="${q <= s ? 'on' : ''}"></i>`).join('') : ''}</span></button>`;
  }).join('');
}

// ---------- Starting a board ----------
function begin(spec: Spec, saved?: Run) {
  let L: Level, sign: Sign;
  if (spec.mode === 'level') { L = makeLevel(spec.n!, seedIndex(spec.n!)); sign = signOf(spec.n!); }
  else { L = freeLevel(spec.seed!, spec.as!); sign = SIGNS[spec.seed! % SIGNS.length]; }
  if (!solve(L).ok) { begin({ mode: 'free', as: spec.as ?? spec.n, label: 'Spare', seed: mix(spec.seed ?? spec.n!, 1) }); return; } // never show a board that cannot be finished
  const b = new Board(L);
  const g: Game = { ...spec, L, b, sign, total: L.arrows.length, moves: [], mistakes: 0, rescued: false, hints: 0, taps: 0, combo: 0, time: 0, since: performance.now(), over: false };
  if (saved) {
    for (const id of saved.moves) if (id < g.total && !b.gone[id] && !b.blocker(id)) { b.remove(id); g.moves.push(id); }
    Object.assign(g, { mistakes: Math.min(MAX_HEARTS - 1, saved.mistakes), rescued: saved.rescued, hints: saved.hints, taps: saved.taps, time: saved.time });
  }
  G = g; show('play'); paintBar(); coach();
  stage.rect = rectOf($('stage')); stage.load(b, sign); zoomLabel();
  say(`${$('lname').textContent}. ${b.left} arrows.`);
  keepRun();
}
const specOf = ({ mode, n, day, seed, as, label }: Spec): Spec => ({ mode, n, day, seed, as, label });
const playLevel = (n: number) => begin({ mode: 'level', n });
function playDaily() {
  const d = new Date(), day = today(d);
  begin({ mode: 'daily', day, seed: +day.replaceAll('-', ''), as: [1100, 150, 260, 380, 520, 700, 900][d.getDay()] });
}
const playFree = (as: number, label: string) => begin({ mode: 'free', as, label, seed: (Math.random() * 2 ** 31) | 0 });
/** Writes the unfinished board. Called after every move, so nothing is lost if the app is closed. */
function keepRun() {
  if (!G || G.over) return;
  const { moves, mistakes, rescued, hints, taps, time } = G;
  store.saveRun({ ...specOf(G), moves, mistakes, rescued, hints, taps, time });
}
function resume(mode: PlayMode): boolean {
  const r = store.runs.get(mode);
  if (!r || (mode === 'level' && !store.isOpen(r.n!)) || (mode === 'daily' && r.day !== today())) return false;
  begin(specOf(r), r); return true;
}
function tick() { if (!G || G.over) return; const t = performance.now(); if (!dialog && !document.hidden && screen === 'play') G.time += Math.min(600, (t - G.since) / 1000); G.since = t; }

// ---------- In-play display ----------
function paintBar() {
  if (!G) return;
  $('lname').textContent = G.mode === 'level' ? `Level ${fmt(G.n!)}` : G.mode === 'daily' ? 'Daily puzzle' : 'Free play';
  $('lsub').textContent = G.mode === 'level' ? NAMES[routeOf(G.n!)] + (G.n! % 10 === 0 ? ', summit' : '') : G.mode === 'daily' ? new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) : G.label + ' board';
  hearts(); progress(); paintHints();
}
const paintHints = () => { $('nhint').textContent = String(store.data.hints); };
function hearts() {
  const left = MAX_HEARTS - G!.mistakes;
  $('hearts').innerHTML = [0, 1, 2].map(i => `<svg class="${i < left ? '' : 'off'}"><use href="#heart"/></svg>`).join('');
  $('hearts').setAttribute('aria-label', `${left} hearts left`);
}
function progress() { ($('meter').firstElementChild as HTMLElement).style.transform = `scaleX(${(G!.total - G!.b.left) / G!.total})`; }
function zoomLabel() { $('zlabel').textContent = stage.zoom > 1.05 ? 'Fit' : 'Zoom'; }
const PICT = {
  hand: '<svg viewBox="0 0 34 34"><path d="M5 24h16" stroke="#ffc61a" stroke-width="6" stroke-linecap="round"/><path d="m20 15 11 9-11 9z" fill="#ffc61a"/><path d="M5 24V6" stroke="#ffc61a" stroke-width="6" stroke-linecap="round"/></svg>',
  lock: '<svg viewBox="0 0 34 34"><circle cx="17" cy="17" r="16" fill="#fff"/><path d="M9 16h16v10H9z" fill="#17161a"/><path d="M12 16v-3a5 5 0 0 1 10 0v3" fill="none" stroke="#17161a" stroke-width="3"/></svg>',
  plate: '<svg viewBox="0 0 34 34"><rect x="2" y="2" width="30" height="30" rx="6" fill="#fff"/><path d="M10 24 24 10" stroke="#17161a" stroke-width="6" stroke-linecap="round"/></svg>',
  twin: '<svg viewBox="0 0 34 34"><path d="M3 17h28" stroke="#fff" stroke-width="13" stroke-linecap="round"/><path d="M3 17h28" stroke="#17161a" stroke-width="4" stroke-linecap="round"/></svg>',
};
function coach() {
  const { L } = G!, seen = store.data.seen, lv = G!.mode === 'level' ? G!.n! : 0;
  let t: [keyof typeof PICT, string] | null = null;
  const first = (k: string, at: number) => (lv >= at && lv < at + 3) || !seen[k];
  if (lv === 1) t = ['hand', 'Tap an arrow to send it off the sign. It can only leave if nothing is in its way.'];
  else if (lv === 2) t = ['hand', 'Tapping a blocked arrow costs a heart. Clear whatever is in front of it first.'];
  else if (lv === 3) t = ['hand', 'Not sure? Hold an arrow to see where it would go, then let go. That costs nothing.'];
  else if (L.twins.length && first('twins', UNLOCK.twins)) { t = ['twin', 'Striped arrows are twins. They leave together, so both need a clear way out.']; seen.twins = true; }
  else if (L.plates.some(p => p) && first('plates', UNLOCK.plates)) { t = ['plate', 'Turn plates bend an arrow’s way out by a quarter turn. Nothing else changes.']; seen.plates = true; }
  else if (L.locks.length && first('locks', UNLOCK.locks)) { t = ['lock', 'A padlocked arrow is stuck until the arrow with the matching key has left.']; seen.locks = true; }
  $('coach').hidden = !t; if (t) $('coach').innerHTML = PICT[t[0]] + `<span>${t[1]}</span>`;
}

// ---------- Moves ----------
function tapArrow(id: number | null) {
  if (!G || G.over || dialog || id === null || G.b.gone[id]) return;
  tick(); stage.hint = null;
  const g = G, why = g.b.blocker(id);
  if (why?.type === 'hit' && stage.anims.some(a => a.kind === 'bump' && a.id === why.arrow && performance.now() - a.t0 < 450)) return; // double tap, one mistake
  g.taps++; store.data.taps++;
  if (!why) {
    const gone = g.b.remove(id); g.moves.push(id);
    stage.launch(gone); sfx('go', g.combo++ % 11); buzz(12);
    if (g.L.locks.some(k => gone.includes(k.key) && !g.b.gone[k.lock])) { setTimeout(() => sfx('unlock'), 180); say('Padlock opened.'); }
    progress(); say(`${g.b.left} left.`);
    if (!g.b.left) win(g); else keepRun();
    return;
  }
  if (why.type === 'lock') { stage.shake(why.arrow, why.by); sfx('lock'); toast('Padlocked. The arrow with the matching key leaves first.'); return; }
  stage.bump(why.arrow, why.by, why.dist); g.combo = 0; g.mistakes++; hearts(); sfx('bump'); buzz([30, 40, 30]);
  say(`Blocked. ${MAX_HEARTS - g.mistakes} hearts left.`);
  if (g.mistakes >= MAX_HEARTS) { g.over = true; store.data.seconds += Math.round(g.time); store.dropRun(g.mode); store.save(); setTimeout(() => { if (G === g) lose(g); }, 650); } else keepRun();
}
function useHint() {
  if (!G || G.over || dialog) return;
  const b = G.b;
  if (stage.hint !== null && !b.gone[stage.hint]) { stage.suggest(stage.hint); return; }
  if (store.data.hints < 1) { toast('No hints left. Clear a summit level or the daily puzzle to earn more.'); return; }
  const f = b.freeMoves(); if (!f.length) return;
  // Suggest the arrow that opens up the most others.
  const score = (id: number) => { const ids = b.group(id); let s = 0; b.tracks.forEach((t, a) => { if (!b.gone[a] && t.cells.some(c => ids.includes(b.grid[c]))) s++; }); return s; };
  f.sort((a, c) => score(c) - score(a));
  store.data.hints--; store.data.hintsUsed++; G.hints++; store.save(); paintHints();
  if (stage.zoom > 1) { stage.zoom = 1; stage.clampPan(); zoomLabel(); }
  stage.suggest(f[0]); sfx('hint'); keepRun();
}

// ---------- End of a board ----------
function win(g: Game) {
  g.over = true; store.dropRun(g.mode);
  const d = store.data, stars = g.rescued ? 1 : 3 - g.mistakes;
  let bonus = 0; const notes: string[] = [];
  d.freed += g.total; d.boards++; d.seconds += Math.round(g.time); if (stars === 3) d.flawless++;
  if (g.mode === 'level') {
    const n = g.n!, was = store.levels.get(n);
    store.record(n, stars, Math.max(1, g.time), g.taps);
    if (was?.time && g.time < was.time) notes.push('New best time.');
    if (!was && n % 10 === 0) bonus = 2;
    if (!was && n % PER_ROUTE === 0) { bonus = 5; notes.push(n === LEVELS ? 'That was the last exit. You cleared the whole road.' : `${NAMES[routeOf(n)]} is complete. Next up: ${NAMES[routeOf(n) + 1]}.`); }
  } else if (g.mode === 'daily') {
    if (d.dailyLast !== g.day) { d.streak = d.dailyLast === yesterday() ? d.streak + 1 : 1; d.bestStreak = Math.max(d.bestStreak, d.streak); d.dailyLast = g.day!; bonus = 2; notes.push(d.streak > 1 ? `${d.streak} days in a row.` : 'Come back tomorrow to start a streak.'); store.recordDaily({ day: g.day!, stars, time: Math.round(g.time) }); }
  } else d.free++;
  d.hints = Math.min(99, d.hints + bonus);
  if (bonus) notes.push(`You earned ${bonus} hints.`);
  const won = grantAwards(store);
  store.save(); void protectStorage();
  setTimeout(() => {
    if (G !== g) return;
    stage.confetti(); sfx('win'); buzz([20, 30, 20, 30, 60]);
    for (let i = 0; i < stars; i++) setTimeout(() => sfx('star', i), 650 + i * 170);
    const next = g.mode === 'level' ? (g.n === LEVELS ? ['map', 'See all levels'] : ['next', `Play level ${fmt(g.n! + 1)}`]) : g.mode === 'daily' ? ['continue', 'Back to the road'] : ['again', 'New board'];
    openCard('win', `<h2 id="ct">${['', 'You made it', 'Nicely done', 'Flawless'][stars]}</h2>
      <div class="win" role="img" aria-label="${stars} of 3 stars">${[1, 2, 3].map(i => `<svg class="${i <= stars ? 'on' : ''}" style="animation-delay:${0.15 + i * 0.16}s"><use href="#star"/></svg>`).join('')}</div>
      <div class="facts"><span><b>${g.total}</b>arrows</span><span><b>${clock(g.time)}</b>time</span><span><b>${g.mistakes}</b>${g.mistakes === 1 ? 'mistake' : 'mistakes'}</span></div>
      ${notes.length ? `<p>${notes.join(' ')}</p>` : ''}${won.map(a => `<p><b>Award: ${a.name}.</b> ${a.how}. +${a.hints} ${a.hints === 1 ? 'hint' : 'hints'}</p>`).join('')}
      <button class="sign y" data-do="${next[0]}">${next[1]}</button>
      <div class="two"><button class="txt" data-do="restart">Play again</button><button class="txt" data-do="home">Menu</button></div>`);
  }, 620);
}
function lose(g: Game) {
  sfx('lose');
  openCard('lose', `<h2 id="ct">Out of hearts</h2><p>${g.b.left} of ${g.total} arrows were still on the sign.</p>
    <button class="sign y" data-do="restart">Try again</button>
    ${store.data.hints > 0 ? '<button class="sign" data-do="rescue"><span>Keep going<small>Uses 1 hint, finishes with 1 star</small></span></button>' : ''}
    <button class="txt" data-do="home">Menu</button>`);
}

// ---------- Dialogs ----------
let backTo: HTMLElement | null = null;
function openCard(kind: string, html: string) {
  tick(); dialog = kind; backTo ??= document.activeElement as HTMLElement | null; $('card').innerHTML = html; $('card').scrollTop = 0; $('veil').hidden = false;
  clearTimeout(offerT); $('update').hidden = true;
  for (const s of SCREENS) $(s).inert = true;
  $('card').focus({ preventScroll: true });
}
function closeDialog() {
  if (!dialog) return;
  dialog = null; $('veil').hidden = true; for (const s of SCREENS) $(s).inert = false;
  if (G) G.since = performance.now();
  if (backTo?.isConnected) backTo.focus({ preventScroll: true });
  backTo = null; offerUpdate();
}
const lazyCard = (kind: string, make: (x: typeof import('./extras.ts')) => string) => extras().then(x => openCard(kind, make(x))).catch(() => toast('That page could not be opened. Please try again.'));

const actions: Record<string, () => void> = {
  home: goHome, map: () => { if (!leaving('map', () => show('map'))) show('map'); }, close: closeDialog,
  settings: () => void lazyCard('settings', x => x.settingsCard()),
  awards: () => void lazyCard('awards', x => x.awardsCard(store, AWARDS)),
  backup: () => void lazyCard('backup', x => x.backupCard(store)),
  install: () => { if (canPrompt()) void install(); else void lazyCard('install', x => x.installCard()); },
  continue: () => { if (!leaving('continue', actions.continue) && !resume('level')) playLevel(store.next); },
  daily: () => { if (!resume('daily')) playDaily(); },
  freeplay: () => openCard('free', `<h2 id="ct">Free play</h2><p>A new board every time, as many as you like. It doesn’t affect your stars.</p>${store.runs.has('free') ? '<button class="sign y" data-do="freeresume">Resume your board</button>' : ''}<div class="two">${FREE.map(([t, as]) => `<button class="sign" data-free="${as}">${t}</button>`).join('')}</div><button class="txt" data-do="close">Cancel</button>`),
  freeresume: () => { resume('free'); },
  next: () => { const n = G!.n! + 1; if (!leaving('level:' + n, () => playLevel(n))) playLevel(n); },
  again: () => { const { as, label } = G!; if (!leaving('home', () => playFree(as!, label!))) playFree(as!, label!); },
  restart: () => begin(specOf(G!)),
  hint: useHint,
  rescue: () => { const g = G!; store.data.hints--; store.save(); g.mistakes = MAX_HEARTS - 1; g.rescued = true; g.over = false; g.since = performance.now(); closeDialog(); paintBar(); keepRun(); },
  zoom: () => { const r = stage.rect!; stage.zoomAt(stage.zoom > 1.05 ? 1 : 1.9, r.x + r.w / 2, r.y + r.h / 2); zoomLabel(); },
  fullscreen: () => { if (document.fullscreenElement) void document.exitFullscreen(); else document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => toast('Full screen isn’t available here.')); closeDialog(); },
  export: () => void extras().then(x => x.saveBackup(store)).then(m => { if (m) toast(m); }),
  import: () => $('pickfile').click(),
  askreset: () => openCard('reset', `<h2 id="ct">Erase progress?</h2><p>This removes ${fmt(store.total)} stars, your awards, your streak and your hints. It can’t be undone unless you have a backup.</p><button class="sign" style="--c:#d9202b;--k:#fff" data-do="reset">Erase everything</button><button class="sign" data-do="settings">Keep my progress</button>`),
  reset: () => void store.reset().then(() => { G = null; show('home'); toast('Progress erased'); }),
  updatenow: () => { $('update').hidden = true; clearTimeout(offerT); toast('Updating…', 30_000); void switchVersion(screen === 'map' ? 'map' : 'home', 30_000).then(() => toast('The update will finish next time you open the game.', 4000)); },
  updatelater: putOff,
};
document.addEventListener('click', e => {
  const t = (e.target as Element).closest('button'); if (!t || t.disabled) return;
  wake(); const d = t.dataset;
  if (d.do !== 'hint') sfx('tap');
  if (d.do) actions[d.do]?.();
  else if (d.level) playLevel(+d.level);
  else if (d.route) { const i = +d.route; unfold(openRoute === i ? -1 : i); if (openRoute === i) $('r' + i).scrollIntoView({ block: 'nearest' }); }
  else if (d.free) { const as = +d.free; playFree(as, FREE.find(f => f[1] === as)![0]); }
  else if (d.theme) { store.data.theme = d.theme as Theme; store.save(); look(); for (const b of t.parentElement!.children) b.setAttribute('aria-checked', String(b === t)); }
  else if (d.set) {
    const k = d.set as 'sound' | 'buzz' | 'track' | 'openAll' | 'safe', v: boolean = !store.data[k]; store.data[k] = v;
    t.setAttribute('aria-checked', String(v)); store.save(); wake();
    if (k === 'safe') look();
    if (k === 'openAll' && screen === 'map') unfold(openRoute);
  }
});
const CLOSABLE = ['settings', 'free', 'awards', 'backup', 'install', 'reset'];
$('veil').addEventListener('pointerdown', e => { if (e.target === $('veil') && dialog && CLOSABLE.includes(dialog)) closeDialog(); });
$('pickfile').addEventListener('change', async e => {
  const box = e.target as HTMLInputElement, f = box.files?.[0]; if (!f) return;
  const ok = f.size < 5e6 && (await store.importText(await f.text().catch(() => ''))); box.value = '';
  if (!ok) { toast('That file isn’t an Arrow Escape backup, so nothing was changed.', 4000); return; }
  look(); closeDialog(); if (screen === 'home') paintHome(); else if (screen === 'map') paintMap();
  toast(`Backup restored: ${fmt(store.cleared)} levels, ${fmt(store.total)} stars.`, 4000);
});

// ---------- Board input: tap, hold to preview, drag to pan, pinch or wheel to zoom ----------
const touches = new Map<number, { x: number; y: number }>();
let hold = 0;
interface Tap { x: number; y: number; id: number | null; pan: boolean; peeked: boolean }
let tapG: Tap | null = null;
let pinchG: { dist: number; zoom: number; mx: number; my: number } | null = null;
const drop = () => { clearTimeout(hold); stage.press = null; stage.peek = null; stage.wake(); };
cv.addEventListener('pointerdown', e => {
  lastTouch = performance.now();
  if (screen !== 'play' || dialog || e.button > 0) return;
  wake(); try { cv.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); stage.cursor = null;
  if (touches.size === 2) { const [a, b] = [...touches.values()]; drop(); tapG = null; pinchG = { dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, zoom: stage.zoom, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; return; }
  if (touches.size > 2) return;
  const id = stage.pick(e.clientX, e.clientY), g: Tap = { x: e.clientX, y: e.clientY, id, pan: false, peeked: false };
  tapG = g;
  stage.press = id; stage.wake();
  if (id !== null && store.data.track) hold = window.setTimeout(() => { if (tapG === g && !g.pan && !G?.b.gone[id]) { g.peeked = true; stage.peek = id; stage.wake(); buzz(8); } }, 260);
});
cv.addEventListener('pointermove', e => {
  if (screen !== 'play') return;
  const p = touches.get(e.pointerId);
  if (!p) { if (e.pointerType === 'mouse' && !dialog) { const id = G && !G.over ? stage.pick(e.clientX, e.clientY) : null; cv.style.cursor = id === null ? '' : 'pointer'; if (id !== stage.press) { stage.press = id; stage.wake(); } } return; }
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (pinchG && touches.size >= 2) {
    const [a, b] = [...touches.values()], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    stage.zoomAt((pinchG.zoom * Math.hypot(a.x - b.x, a.y - b.y)) / pinchG.dist, mx, my); stage.pan(mx - pinchG.mx, my - pinchG.my); pinchG.mx = mx; pinchG.my = my; zoomLabel();
  } else if (tapG) {
    if (!tapG.pan && Math.hypot(e.clientX - tapG.x, e.clientY - tapG.y) > 12) { tapG.pan = true; drop(); }
    if (tapG.pan && stage.zoom > 1) stage.pan(dx, dy);
  }
});
const lift = (e: PointerEvent) => {
  if (!touches.delete(e.pointerId)) return;
  const g = tapG; tapG = null; drop();
  if (!touches.size) pinchG = null;
  if (e.type === 'pointerup' && g && !g.pan && !g.peeked && screen === 'play') tapArrow(g.id);
};
cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('touchmove', e => e.preventDefault(), { passive: false }); // iOS: no rubber-banding under the board
document.addEventListener('gesturestart', e => { if (screen === 'play') e.preventDefault(); }); // iOS: pinch zooms the board, not the page
cv.addEventListener('wheel', e => { if (screen !== 'play' || dialog) return; e.preventDefault(); stage.zoomAt(stage.zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12), e.clientX, e.clientY); zoomLabel(); }, { passive: false });

// Keyboard: arrows move between arrows, Enter or Space sends, H hints, R restarts, Escape goes back.
document.addEventListener('keydown', e => {
  lastTouch = performance.now();
  if (e.key === 'Escape') { if (dialog && CLOSABLE.includes(dialog)) closeDialog(); else if (!dialog && screen !== 'home') goHome(); return; }
  if (dialog) {
    if (e.key === 'Tab') { const f = [...$('card').querySelectorAll('button')], i = f.indexOf(document.activeElement as HTMLButtonElement), n = e.shiftKey ? i - 1 : i + 1; if (n < 0 || n >= f.length) { e.preventDefault(); f[n < 0 ? f.length - 1 : 0]?.focus(); } }
    return;
  }
  if (screen !== 'play' || !G || G.over || e.ctrlKey || e.metaKey || e.altKey) return;
  const dir = ({ ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowLeft: [-1, 0] } as Record<string, number[]>)[e.key];
  if (dir) {
    e.preventDefault(); const gone = G.b.gone, live = [...gone.keys()].filter(i => !gone[i]);
    if (stage.cursor === null || gone[stage.cursor]) stage.cursor = live[0];
    else {
      const o = stage.where(stage.cursor); let best: number | null = null, bd = 1e9;
      for (const i of live) { if (i === stage.cursor) continue; const p = stage.where(i), f = (p.x - o.x) * dir[0] + (p.y - o.y) * dir[1], s = Math.abs((p.x - o.x) * dir[1]) + Math.abs((p.y - o.y) * dir[0]); if (f > 1 && f + s * 2 < bd) { bd = f + s * 2; best = i; } }
      if (best !== null) stage.cursor = best;
    }
    cv.focus({ preventScroll: true }); stage.wake();
  } else if ((e.key === 'Enter' || e.key === ' ') && (document.activeElement === cv || document.activeElement === document.body) && stage.cursor !== null) { e.preventDefault(); wake(); tapArrow(stage.cursor); }
  else if (e.key === 'h' || e.key === 'H') { wake(); useHint(); } else if (e.key === 'r' || e.key === 'R') actions.restart();
});

// ---------- Lifecycle ----------
const refit = () => { if (screen !== 'map') stage.fit(rectOf($(screen === 'home' ? 'spot' : 'stage'))); };
const ro = new ResizeObserver(refit); ro.observe($('stage')); ro.observe($('spot')); addEventListener('resize', refit);
function toBackground() { if (G && !G.over) { if (!dialog) G.time += Math.min(600, (performance.now() - G.since) / 1000); G.since = performance.now(); keepRun(); } drop(); clearTimeout(demoT); stage.pause(); hush(); }
async function toForeground() {
  lastTouch = performance.now(); if (G) G.since = performance.now();
  stage.unpause(); await store.refresh(); paintHints();
  if (screen === 'home' && !dialog) { paintHome(); demo(); }
  checkForUpdate();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) toBackground(); else void toForeground(); });
addEventListener('pagehide', () => keepRun());
addEventListener('offline', () => { if (!inPuzzle()) toast('You’re offline. Everything still works.'); });

function open(where: string) {
  const [what, arg] = where.split(':');
  if (what === 'level' && +arg >= 1 && +arg <= LEVELS && store.isOpen(+arg)) playLevel(+arg);
  else if (what === 'run' && resume(arg as PlayMode)) return;
  else if (what === 'continue') actions.continue();
  else if (what === 'daily') actions.daily();
  else if (what === 'map') show('map');
  else { show('home'); if (what === 'free') actions.freeplay(); }
}
async function boot() {
  await store.open(); look();
  let intent = new URLSearchParams(location.search).get('go') ?? '';
  try { intent = sessionStorage.getItem('arrow-escape.intent') ?? intent; sessionStorage.removeItem('arrow-escape.intent'); } catch { /* start at the menu */ }
  history.replaceState(null, '', location.pathname);
  open(intent);
  document.documentElement.dataset.ready = '';
  const idle = window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 1500));
  idle(() => { void startWorker(); void extras(); });
}
void boot();

export const debug = { stage, store, pwa, get G() { return G; }, get screen() { return screen; }, get dialog() { return dialog; }, tapArrow };
declare global { interface Window { __arrow: typeof debug } }
window.__arrow = debug; // used by the browser tests
