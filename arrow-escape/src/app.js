// Screens, input, rules of play and progression.
import { LEVELS, PER_ROUTE, ROUTES, UNLOCK, Board, makeLevel, freeLevel, solve, mix } from './engine.js';
import { seedIndex } from './levels.js';
import { Stage, SIGNS } from './stage.js';
import { store, today, yesterday } from './save.js';
import { play as sfx, wake, buzz } from './audio.js';

const $ = id => document.getElementById(id);
const NAMES = ['Mill Lane', 'Station Road', 'Harbour Way', 'Orchard Hill', 'Market Street', 'Bridge End', 'Windmill Rise', 'Canal Walk', 'Quarry Road', 'Lighthouse Point', 'Old Town Loop', 'Ferry Crossing', 'Clock Tower Square', 'Pine Ridge', 'Foundry Row', 'Lake Shore Drive', 'Tunnel Approach', 'Viaduct Road', 'Observatory Hill', 'Saltmarsh Causeway', 'Canyon Switchback', 'Aqueduct Way', 'Glacier Pass', 'Desert Mile', 'Cloud Gate', 'Storm Coast Road', 'Summit Spiral', 'Midnight Ring Road', 'The Interchange', 'Last Exit'];
const routeOf = n => Math.floor((n - 1) / PER_ROUTE);
const signOf = n => SIGNS[routeOf(n) % SIGNS.length];
const fmt = n => n.toLocaleString('en-US');
const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const ico = (id, c = 'i') => `<svg class="${c}"><use href="#${id}"/></svg>`;
const FREE = [['Small', 60], ['Medium', 300], ['Large', 800], ['Giant', 1400]];
const MAX_HEARTS = 3;

const stage = new Stage($('cv'));
let screen = 'home', G = null, dialog = null;

// ---------- Small helpers ----------
let toastT;
function toast(msg) { $('toast').textContent = msg; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 2300); }
const say = t => { $('say').textContent = t; };
function rectOf(el) { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }

const night = matchMedia('(prefers-color-scheme: dark)');
function look() { const t = document.documentElement.dataset.theme; stage.setLook(t === 'dark' || (t !== 'light' && night.matches) ? 'dark' : 'light', store.data.safe); }
night.addEventListener('change', look); new MutationObserver(look).observe(document.documentElement, { attributeFilter: ['data-theme'] });
look();

// ---------- Home ----------
let demoT;
function demo() {
  clearTimeout(demoT);
  const n = Math.max(24, Math.min(store.next, 320)) + ((Math.random() * 20) | 0), L = makeLevel(n, seedIndex(n)), b = new Board(L);
  stage.load(b, signOf(store.next));
  const step = () => {
    if (screen !== 'home') return;
    if (document.hidden || dialog) { demoT = setTimeout(step, 900); return; }
    const f = b.freeMoves();
    if (!f.length) { demoT = setTimeout(demo, 1100); return; }
    stage.launch(b.remove(f[(Math.random() * f.length) | 0]));
    demoT = setTimeout(step, 750);
  };
  demoT = setTimeout(step, 1500);
}
function streakNow() { const d = store.data; return d.dailyLast === today() || d.dailyLast === yesterday() ? d.streak : 0; }
function paintHome() {
  const d = store.data, r = store.run();
  const done = store.cleared === LEVELS;
  $('golabel').textContent = r && r.mode === 'level' ? `Resume level ${fmt(r.n)}` : done ? `Replay level ${fmt(LEVELS)}` : `Play level ${fmt(store.next)}`;
  $('dailynote').textContent = d.dailyLast === today() ? 'Done today' : 'New today';
  $('mapnote').textContent = `${fmt(store.cleared)} of ${fmt(LEVELS)}`;
  $('tstars').textContent = fmt(store.total); $('tclear').textContent = fmt(store.cleared); $('tstreak').textContent = streakNow();
}
function show(name) {
  if (G && screen === 'play' && name !== 'play') { tick(); keepRun(); }
  screen = name; closeDialog();
  for (const s of ['home', 'play', 'map']) $(s).hidden = s !== name;
  $('cv').style.visibility = name === 'map' ? 'hidden' : 'visible';
  $('cv').tabIndex = name === 'play' ? 0 : -1;
  clearTimeout(demoT);
  if (name === 'home') { G = null; paintHome(); stage.rect = rectOf($('spot')); demo(); }
  if (name === 'map') { G = null; stage.sleep(); paintMap(); }
}

// ---------- Level map ----------
let openRoute = -1;
function paintMap(to = routeOf(store.next)) {
  openRoute = to;
  $('routes').innerHTML = Array.from({ length: ROUTES }, (_, i) => {
    const s = SIGNS[i % SIGNS.length], a = i * PER_ROUTE + 1;
    return `<section class="route" id="r${i}" style="--c:${s.panel};--k:${s.ink};--r:${s.rim}"><button data-route="${i}" aria-expanded="false"><span><h3>${NAMES[i]}</h3><p>Levels ${fmt(a)} to ${fmt(a + PER_ROUTE - 1)}</p></span><b></b></button><div class="plates" hidden></div></section>`;
  }).join('');
  for (let i = 0; i < ROUTES; i++) { let t = 0; for (let n = 1; n <= PER_ROUTE; n++) t += store.star(i * PER_ROUTE + n); $('r' + i).querySelector('b').textContent = `${t} of ${PER_ROUTE * 3} stars`; }
  unfold(to); $('r' + to).scrollIntoView({ block: 'start' });
}
function unfold(i) {
  for (const e of document.querySelectorAll('.plates')) { e.hidden = true; e.innerHTML = ''; e.previousElementSibling.setAttribute('aria-expanded', 'false'); }
  openRoute = i; if (i < 0) return;
  const box = $('r' + i).querySelector('.plates'); box.hidden = false; box.previousElementSibling.setAttribute('aria-expanded', 'true');
  box.innerHTML = Array.from({ length: PER_ROUTE }, (_, k) => {
    const n = i * PER_ROUTE + k + 1, s = store.star(n), open = store.isOpen(n);
    return `<button data-level="${n}" class="${s ? 'done' : ''} ${n === store.next ? 'now' : ''}" ${open ? '' : 'disabled'} aria-label="Level ${n}, ${open ? s + ' stars' : 'closed'}">${n}<span class="pip">${s ? [1, 2, 3].map(q => `<i class="${q <= s ? 'on' : ''}"></i>`).join('') : ''}</span></button>`;
  }).join('');
}

// ---------- Starting a board ----------
function begin(spec, saved) {
  let L, sign;
  if (spec.mode === 'level') { L = makeLevel(spec.n, seedIndex(spec.n)); sign = signOf(spec.n); }
  else { L = freeLevel(spec.seed, spec.as); sign = SIGNS[spec.seed % SIGNS.length]; }
  const check = solve(L); // never show a board that cannot be finished
  if (!check.ok) { toast('That board failed its check. Trying another.'); return begin({ mode: 'free', as: spec.as || spec.n, seed: mix(spec.seed || spec.n, 1) }); }
  const b = new Board(L);
  G = { ...spec, L, b, sign, total: L.arrows.length, moves: [], mistakes: 0, rescued: false, hints: 0, combo: 0, time: 0, since: performance.now(), over: false };
  if (saved) {
    for (const id of saved.moves) if (Number.isInteger(id) && id >= 0 && id < G.total && !b.gone[id] && !b.blocker(id)) { b.remove(id); G.moves.push(id); }
    G.mistakes = Math.max(0, Math.min(MAX_HEARTS - 1, saved.mistakes | 0)); G.rescued = !!saved.rescued; G.hints = saved.hints | 0; G.time = +saved.time || 0;
  }
  show('play'); paintBar(); coach();
  stage.rect = rectOf($('stage')); stage.load(b, sign, true); zoomLabel();
  say(`${$('lname').textContent}. ${b.left} arrows.`);
  if (!saved) keepRun();
}
const playLevel = n => begin({ mode: 'level', n });
function playDaily() {
  const d = new Date(), day = today(d), seed = +day.replaceAll('-', '');
  begin({ mode: 'daily', day, seed, as: [1100, 150, 260, 380, 520, 700, 900][d.getDay()] });
}
const playFree = (as, label) => begin({ mode: 'free', as, label, seed: (Math.random() * 2 ** 31) | 0 });
function keepRun() {
  if (!G || G.over) return;
  const { mode, n, day, seed, as, label, moves, mistakes, rescued, hints } = G;
  store.saveRun({ mode, n, day, seed, as, label, moves, mistakes, rescued, hints, time: G.time });
}
function resume(r) {
  const ok = r && Array.isArray(r.moves) && (r.mode === 'level' ? r.n >= 1 && r.n <= LEVELS && store.isOpen(r.n) : Number.isInteger(r.seed) && r.as >= 1 && r.as <= LEVELS && (r.mode === 'free' || r.day === today()));
  if (!ok) return false;
  const { mode, n, day, seed, as, label } = r;
  begin({ mode, n, day, seed, as, label }, r); return true;
}
function tick() { if (!G || G.over) return; const t = performance.now(); if (!dialog && !document.hidden && screen === 'play') G.time += Math.min(600, (t - G.since) / 1000); G.since = t; }

// ---------- In-play display ----------
function paintBar() {
  const lv = G.mode === 'level';
  $('lname').textContent = lv ? `Level ${fmt(G.n)}` : G.mode === 'daily' ? 'Daily puzzle' : 'Free play';
  const e = lv ? G.n % 10 === 0 : false;
  $('lsub').textContent = (lv ? NAMES[routeOf(G.n)] + (e ? ', summit' : '') : G.mode === 'daily' ? new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) : G.label + ' board');
  hearts(); progress(); $('nhint').textContent = store.data.hints;
}
function hearts() {
  const left = MAX_HEARTS - G.mistakes;
  $('hearts').innerHTML = [0, 1, 2].map(i => `<svg class="${i < left ? '' : 'off'}"><use href="#heart"/></svg>`).join('');
  $('hearts').setAttribute('aria-label', `${left} hearts left`);
}
function progress() { $('meter').firstElementChild.style.width = (100 * (G.total - G.b.left)) / G.total + '%'; }
function zoomLabel() { $('zlabel').textContent = stage.zoom > 1.05 ? 'Fit' : 'Zoom'; }
const PICT = {
  hand: '<svg viewBox="0 0 34 34"><path d="M5 24h16" stroke="#ffc61a" stroke-width="6" stroke-linecap="round"/><path d="m20 15 11 9-11 9z" fill="#ffc61a"/><path d="M5 24V6" stroke="#ffc61a" stroke-width="6" stroke-linecap="round"/></svg>',
  lock: '<svg viewBox="0 0 34 34"><circle cx="17" cy="17" r="16" fill="#fff"/><path d="M9 16h16v10H9z" fill="#17161a"/><path d="M12 16v-3a5 5 0 0 1 10 0v3" fill="none" stroke="#17161a" stroke-width="3"/></svg>',
  plate: '<svg viewBox="0 0 34 34"><rect x="2" y="2" width="30" height="30" rx="6" fill="#fff"/><path d="M10 24 24 10" stroke="#17161a" stroke-width="6" stroke-linecap="round"/></svg>',
  twin: '<svg viewBox="0 0 34 34"><path d="M3 17h28" stroke="#fff" stroke-width="13" stroke-linecap="round"/><path d="M3 17h28" stroke="#17161a" stroke-width="4" stroke-linecap="round"/></svg>',
};
function coach() {
  const { L } = G, seen = store.data.seen, lv = G.mode === 'level' ? G.n : 0; let t = null;
  const first = (k, at) => (lv >= at && lv < at + 3) || !seen[k];
  if (lv === 1) t = ['hand', 'Tap an arrow to send it off the sign. It can only leave if nothing is in its way.'];
  else if (lv === 2) t = ['hand', 'Tapping a blocked arrow costs a heart. Clear whatever is in front of it first.'];
  else if (lv === 3) t = ['hand', 'Not sure? Hold an arrow to see where it would go, then let go. That costs nothing.'];
  else if (L.twins.length && first('twins', UNLOCK.twins)) { t = ['twin', 'Striped arrows are twins. They leave together, so both need a clear way out.']; seen.twins = true; }
  else if (L.plates.some(p => p) && first('plates', UNLOCK.plates)) { t = ['plate', 'Turn plates bend an arrow’s way out by a quarter turn. Nothing else changes.']; seen.plates = true; }
  else if (L.locks.length && first('locks', UNLOCK.locks)) { t = ['lock', 'A padlocked arrow is stuck until the arrow with the matching key has left.']; seen.locks = true; }
  $('coach').hidden = !t; if (t) $('coach').innerHTML = PICT[t[0]] + `<span>${t[1]}</span>`;
}

// ---------- Moves ----------
function tapArrow(id) {
  if (!G || G.over || dialog || id === null || G.b.gone[id]) return;
  tick(); stage.hint = null;
  const why = G.b.blocker(id);
  if (!why) {
    const gone = G.b.remove(id); G.moves.push(id);
    stage.launch(gone); sfx('go', G.combo++ % 11); buzz(12);
    if (G.L.locks.some(k => gone.includes(k.key) && !G.b.gone[k.lock])) { setTimeout(() => sfx('unlock'), 180); say('Padlock opened.'); }
    progress(); say(`${G.b.left} left.`);
    if (!G.b.left) win(); else keepRun();
    return;
  }
  if (why.type === 'lock') { stage.shake(why.arrow, why.by); sfx('lock'); toast('Padlocked. The arrow with the matching key leaves first.'); return; }
  if (stage.anims.some(a => a.kind === 'bump' && a.id === why.arrow && performance.now() - a.t0 < 450)) return; // double tap, one mistake
  stage.bump(why.arrow, why.by, why.dist); G.combo = 0; G.mistakes++; hearts(); sfx('bump'); buzz([30, 40, 30]);
  say(`Blocked. ${MAX_HEARTS - G.mistakes} hearts left.`);
  if (G.mistakes >= MAX_HEARTS) { G.over = true; store.saveRun(null); const g = G; setTimeout(() => { if (G === g) lose(); }, 650); } else keepRun();
}
function useHint() {
  if (!G || G.over) return;
  if (stage.hint !== null && !G.b.gone[stage.hint]) return;
  if (store.data.hints < 1) { toast('No hints left. Clear a summit level or the daily puzzle to earn more.'); return; }
  const f = G.b.freeMoves(); if (!f.length) return;
  // Suggest the arrow that opens up the most others.
  const score = id => { const ids = G.b.group(id); let s = 0; G.b.tracks.forEach((t, a) => { if (!G.b.gone[a] && t.cells.some(c => ids.includes(G.b.grid[c]))) s++; }); return s; };
  f.sort((a, b) => score(b) - score(a));
  store.data.hints--; G.hints++; store.save(); $('nhint').textContent = store.data.hints;
  if (stage.zoom > 1) { stage.zoom = 1; stage.clampPan(); zoomLabel(); }
  stage.hint = f[0]; stage.wake(); sfx('hint'); keepRun();
}

// ---------- End of a board ----------
function win() {
  G.over = true; store.saveRun(null);
  const g = G, d = store.data, stars = g.rescued ? 1 : 3 - g.mistakes, first = g.mode === 'level' && !store.star(g.n);
  let bonus = 0, note = '';
  d.freed += g.total; if (stars === 3) d.flawless++;
  if (g.mode === 'level') {
    store.setStar(g.n, stars);
    if (first && g.n % 10 === 0) bonus = 2;
    if (first && g.n % PER_ROUTE === 0) { bonus = 5; note = g.n === LEVELS ? 'That was the last exit. You cleared the whole road.' : `${NAMES[routeOf(g.n)]} is complete. Next up: ${NAMES[routeOf(g.n) + 1]}.`; }
  } else if (g.mode === 'daily') {
    if (d.dailyLast !== g.day) { d.streak = d.dailyLast === yesterday() ? d.streak + 1 : 1; d.bestStreak = Math.max(d.bestStreak, d.streak); d.dailyLast = g.day; d.dailies++; bonus = 2; note = d.streak > 1 ? `${d.streak} days in a row.` : 'Come back tomorrow to start a streak.'; }
  } else d.free++;
  d.hints = Math.min(99, d.hints + bonus); store.save();
  if (bonus) note += `${note ? ' ' : ''}You earned ${bonus} hints.`;
  setTimeout(() => {
    if (G !== g) return;
    stage.confetti(); sfx('win'); buzz([20, 30, 20, 30, 60]);
    for (let i = 0; i < stars; i++) setTimeout(() => sfx('star', i), 650 + i * 170);
    const last = g.mode === 'level' && g.n === LEVELS;
    const next = g.mode === 'level' ? (last ? ['map', 'See all levels'] : ['next', `Play level ${fmt(g.n + 1)}`]) : g.mode === 'daily' ? ['continue', 'Back to the road'] : ['again', 'New board'];
    open('win', `<h2 id="ct">${['', 'You made it', 'Nicely done', 'Flawless'][stars]}</h2>
      <div class="win" role="img" aria-label="${stars} of 3 stars">${[1, 2, 3].map(i => `<svg class="${i <= stars ? 'on' : ''}" style="animation-delay:${0.15 + i * 0.16}s"><use href="#star"/></svg>`).join('')}</div>
      <div class="facts"><span><b>${g.total}</b>arrows</span><span><b>${clock(g.time)}</b>time</span><span><b>${g.mistakes}</b>${g.mistakes === 1 ? 'mistake' : 'mistakes'}</span></div>
      ${note ? `<p>${note}</p>` : ''}<button class="sign y" data-do="${next[0]}">${next[1]}</button>
      <div class="two"><button class="txt" data-do="restart">Play again</button><button class="txt" data-do="home">Menu</button></div>`);
  }, 620);
}
function lose() {
  sfx('lose');
  const can = store.data.hints > 0;
  open('lose', `<h2 id="ct">Out of hearts</h2><p>${G.b.left} of ${G.total} arrows were still on the sign.</p>
    <button class="sign y" data-do="restart">Try again</button>
    ${can ? '<button class="sign" data-do="rescue"><span>Keep going<small>Uses 1 hint, finishes with 1 star</small></span></button>' : ''}
    <button class="txt" data-do="home">Menu</button>`);
}

// ---------- Dialogs ----------
let backTo = null;
function open(kind, html) {
  tick(); dialog = kind; backTo = backTo || document.activeElement; $('card').innerHTML = html; $('veil').hidden = false;
  for (const s of ['home', 'play', 'map']) $(s).inert = true;
  $('card').focus({ preventScroll: true });
}
function closeDialog() {
  if (!dialog) return;
  dialog = null; $('veil').hidden = true; for (const s of ['home', 'play', 'map']) $(s).inert = false;
  if (G) G.since = performance.now();
  if (backTo?.isConnected) backTo.focus({ preventScroll: true }); backTo = null;
}
function settings() {
  const d = store.data, row = (k, t, s) => `<div class="row"><span>${t}${s ? `<small>${s}</small>` : ''}</span><button class="sw" role="switch" id="set-${k}" data-set="${k}" aria-checked="${d[k]}" aria-label="${t}"></button></div>`;
  open('settings', `<h2 id="ct">Settings</h2>${row('sound', 'Sound')}${row('buzz', 'Vibration', 'On phones that allow it')}${row('track', 'Hold to preview', 'Press and hold an arrow to see its way out')}${row('safe', 'Colour-blind palette', 'Seven arrow colours that stay easy to tell apart')}${row('openAll', 'Open every level', 'Skip ahead to any of the 1,500 levels')}
    <p style="font-size:15px">${fmt(d.freed)} arrows freed, ${fmt(d.flawless)} flawless boards, best streak ${d.bestStreak}. Progress is saved in ${store.where}.</p>
    <button class="sign y" data-do="close">Done</button><button class="txt" data-do="askreset">Erase progress</button>`);
}
const actions = {
  home: () => show('home'), map: () => show('map'), settings, close: closeDialog,
  continue: () => { const r = store.run(); if (!(r?.mode === 'level' && resume(r))) playLevel(store.next); },
  daily: () => { const r = store.run(); if (!(r?.mode === 'daily' && resume(r))) playDaily(); },
  freeplay: () => open('free', `<h2 id="ct">Free play</h2><p>A new board every time, as many as you like. It doesn’t affect your stars.</p><div class="two">${FREE.map(([t, as]) => `<button class="sign" data-free="${as}">${t}</button>`).join('')}</div><button class="txt" data-do="close">Cancel</button>`),
  next: () => playLevel(G.n + 1),
  again: () => playFree(G.as, G.label),
  restart: () => { const { mode, n, day, seed, as, label } = G; begin({ mode, n, day, seed, as, label }); },
  hint: useHint,
  rescue: () => { store.data.hints--; store.save(); G.mistakes = MAX_HEARTS - 1; G.rescued = true; G.over = false; G.since = performance.now(); closeDialog(); paintBar(); keepRun(); },
  zoom: () => { const r = stage.rect; stage.zoomAt(stage.zoom > 1.05 ? 1 : 1.9, r.x + r.w / 2, r.y + r.h / 2); zoomLabel(); },
  askreset: () => open('reset', `<h2 id="ct">Erase progress?</h2><p>This removes ${fmt(store.total)} stars, your streak and your hints. It can’t be undone.</p><button class="sign" style="--c:#d9202b;--k:#fff" data-do="reset">Erase everything</button><button class="sign" data-do="settings">Keep my progress</button>`),
  reset: () => { store.reset(); show('home'); toast('Progress erased'); },
};
document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t || t.disabled) return;
  wake(); const d = t.dataset;
  if (d.do !== 'hint') sfx('tap');
  if (d.do) actions[d.do]?.();
  else if (d.level) playLevel(+d.level);
  else if (d.route) { const i = +d.route; unfold(openRoute === i ? -1 : i); if (openRoute === i) $('r' + i).scrollIntoView({ block: 'nearest' }); }
  else if (d.free) { const as = +d.free; playFree(as, FREE.find(f => f[1] === as)[0]); }
  else if (d.set) { store.data[d.set] = !store.data[d.set]; t.setAttribute('aria-checked', store.data[d.set]); store.save(); wake(); if (d.set === 'safe') look(); if (d.set === 'openAll' && screen === 'map') unfold(openRoute); }
});
$('veil').addEventListener('pointerdown', e => { if (e.target === $('veil') && (dialog === 'settings' || dialog === 'free')) closeDialog(); });

// ---------- Board input: tap, hold to preview, drag to pan, pinch or wheel to zoom ----------
const cv = $('cv'), touches = new Map(); let hold = 0, gest = null;
const drop = () => { clearTimeout(hold); stage.press = null; stage.peek = null; stage.wake(); };
cv.addEventListener('pointerdown', e => {
  if (screen !== 'play' || dialog || e.button > 0) return;
  wake(); try { cv.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  stage.cursor = null;
  if (touches.size === 2) { const [a, b] = [...touches.values()]; drop(); gest = { pinch: Math.hypot(a.x - b.x, a.y - b.y) || 1, zoom: stage.zoom, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; return; }
  if (touches.size > 2) return;
  const id = stage.pick(e.clientX, e.clientY);
  gest = { x: e.clientX, y: e.clientY, id, pan: false, peeked: false };
  stage.press = id; stage.wake();
  if (id !== null && store.data.track) hold = setTimeout(() => { if (gest && gest.id === id && !gest.pan && !G?.b.gone[id]) { gest.peeked = true; stage.peek = id; stage.wake(); buzz(8); } }, 260);
});
cv.addEventListener('pointermove', e => {
  if (screen !== 'play') return;
  const p = touches.get(e.pointerId);
  if (!p) { if (e.pointerType === 'mouse' && !dialog) { const id = G && !G.over ? stage.pick(e.clientX, e.clientY) : null; cv.style.cursor = id === null ? '' : 'pointer'; if (id !== stage.press) { stage.press = id; stage.wake(); } } return; }
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (!gest) return;
  if (gest.pinch && touches.size >= 2) {
    const [a, b] = [...touches.values()], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    stage.zoomAt((gest.zoom * Math.hypot(a.x - b.x, a.y - b.y)) / gest.pinch, mx, my); stage.pan(mx - gest.mx, my - gest.my); gest.mx = mx; gest.my = my; zoomLabel();
  } else if (!gest.pinch) {
    if (!gest.pan && Math.hypot(e.clientX - gest.x, e.clientY - gest.y) > 12) { gest.pan = true; drop(); }
    if (gest.pan && stage.zoom > 1) stage.pan(dx, dy);
  }
});
const lift = e => {
  if (!touches.delete(e.pointerId)) return;
  const g = gest; drop();
  if (touches.size) { if (!g?.pinch) gest = { pan: true }; return; }
  gest = null;
  if (e.type === 'pointerup' && g && !g.pinch && !g.pan && !g.peeked && screen === 'play') tapArrow(g.id);
};
cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('wheel', e => { if (screen !== 'play' || dialog) return; e.preventDefault(); stage.zoomAt(stage.zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12), e.clientX, e.clientY); zoomLabel(); }, { passive: false });

// Keyboard: arrows move between arrows, Enter or Space sends, H hints, R restarts, Escape goes back.
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (dialog === 'settings' || dialog === 'free' || dialog === 'reset') closeDialog(); else if (!dialog && screen !== 'home') show('home'); return; }
  if (dialog) {
    if (e.key === 'Tab') { const f = [...$('card').querySelectorAll('button')], i = f.indexOf(document.activeElement), n = e.shiftKey ? i - 1 : i + 1; if (n < 0 || n >= f.length) { e.preventDefault(); f[n < 0 ? f.length - 1 : 0]?.focus(); } }
    return;
  }
  if (screen !== 'play' || !G || G.over || e.ctrlKey || e.metaKey || e.altKey) return;
  const dir = { ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowLeft: [-1, 0] }[e.key];
  if (dir) {
    e.preventDefault(); const live = [...G.b.gone.keys()].filter(i => !G.b.gone[i]);
    if (stage.cursor === null || G.b.gone[stage.cursor]) stage.cursor = live[0];
    else {
      const o = stage.where(stage.cursor); let best = null, bd = 1e9;
      for (const i of live) { if (i === stage.cursor) continue; const p = stage.where(i), f = (p.x - o.x) * dir[0] + (p.y - o.y) * dir[1], s = Math.abs((p.x - o.x) * dir[1]) + Math.abs((p.y - o.y) * dir[0]); if (f > 1 && f + s * 2 < bd) { bd = f + s * 2; best = i; } }
      if (best !== null) stage.cursor = best;
    }
    cv.focus({ preventScroll: true }); stage.wake();
  } else if ((e.key === 'Enter' || e.key === ' ') && (document.activeElement === cv || document.activeElement === document.body) && stage.cursor !== null) { e.preventDefault(); wake(); tapArrow(stage.cursor); }
  else if (e.key === 'h' || e.key === 'H') { wake(); useHint(); } else if (e.key === 'r' || e.key === 'R') actions.restart();
});

// ---------- Lifecycle ----------
const refit = () => { if (screen === 'map') return; stage.fit(rectOf($(screen === 'home' ? 'spot' : 'stage'))); };
new ResizeObserver(refit).observe($('stage')); new ResizeObserver(refit).observe($('spot')); addEventListener('resize', refit);
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (G && !G.over) { G.time += dialog ? 0 : (performance.now() - G.since) / 1000; G.since = performance.now(); keepRun(); } } else if (G) G.since = performance.now(); });
store.onchange = () => { look(); if (screen === 'home') paintHome(); else if (screen === 'map') paintMap(openRoute < 0 ? undefined : openRoute); else if (G) $('nhint').textContent = store.data.hints; };
const boot = d => { if (d?.screen === 'play' && resume(store.run())) return; show(d?.screen === 'map' ? 'map' : 'home'); };
window.claude?.hot?.snapshot?.(() => { tick(); keepRun(); return { screen }; });
if (window.claude?.hot?.ready) window.claude.hot.ready(boot); else boot(window.claude?.hot?.data);
if (screen === 'home' && !stage.L) show('home');
store.connect();
// For automated tests.
export const debug = { stage, store, get G() { return G; }, get screen() { return screen; }, get dialog() { return dialog; }, tapArrow };
window.__arrow = debug;
