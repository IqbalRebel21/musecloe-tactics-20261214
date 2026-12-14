// main.js — input (mouse + keyboard), turn flow, enemy sequencing, screenshot staging.
import { COLS, ROWS, TILE } from './data.js';
import { newBattle, activeUnit, unitAt, moveRange, forecast, strike, useAbility,
  endTurn, planEnemyTurn, pushLog, dist, rangeOf, terrainAt, checkEnd, key } from './engine.js';
import { drawBoard, renderHud, renderForecast } from './render.js';
import { sfx } from './audio.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const view = { hover: null, cursor: { x: 1, y: 4 }, inspected: null, busy: false };
let state = newBattle(0);
let lastForecastKey = '';

function refresh() { renderHud(state, view); updateForecast(); }

function updateForecast() {
  const u = activeUnit(state);
  const target = view.hover && unitAt(state, view.hover.x, view.hover.y);
  let html;
  if (state.phase !== 'play') {
    html = `<h3>🏆 BATTLE OVER</h3>
      <div class="big">${state.phase === 'lost' ? 'The wardens have fallen' : 'Every foe is defeated'}</div>
      <p>${state.phase === 'lost' ? 'Retry the map and use roots cover, stumps and flanking.'
        : 'The boardwalk is safe — for tonight. Take the next map when ready.'}</p>`;
  } else if (u && u.side === 'hero' && state.armed && u.id === 'pip' && view.hover) {
    html = `<h3>✦ GLOWBURST PREVIEW</h3>
      <div class="big">Cross burst: 6 dmg to every foe in it</div>
      <p>Hover a tile — the flask bursts there and on its 4 neighbours. Click to throw.</p>`;
  } else if (u && u.side === 'hero' && target && target.side === 'foe' && !state.acted
      && dist(u, target) <= (state.armed && u.id === 'ondra' ? 3 : rangeOf(state, u))) {
    const opts = state.armed && u.id === 'sela' ? { ignoreCover: true, bonusDmg: 3 } : {};
    const f = forecast(state, u, target, opts);
    html = `<h3>✦ DAMAGE FORECAST</h3>
      <div class="big">${u.name} → ${target.name}: ${f.dmg} dmg · ${f.hit}% hit</div>
      <p>${f.notes.length ? f.notes.join(' · ') : 'Clear shot, no modifiers.'}
      ${f.lethal ? '<b style="color:#8ff0b3">This fells it!</b>' : `Leaves it at ${target.hp - f.dmg} HP.`}
      Click the foe to strike.</p>`;
  } else if (u && u.side === 'hero') {
    const foes = state.units.filter(x => x.alive && x.side === 'foe').length;
    html = `<h3>▶ ${u.name.toUpperCase()}'S TURN</h3>
      <div class="big">${state.moved ? 'Now strike, use ✦, or Wait' : 'Move on blue, then strike'}</div>
      <p>${foes} foes remain. Hover any foe in the red corners for its damage forecast —
      roots cover and flanking change the numbers.</p>`;
  } else {
    html = `<h3>☠ ENEMY TURN</h3><div class="big">${u ? u.name + ' is moving…' : ''}</div>
      <p>Husks hunt the weakest warden they can reach and prefer cover. Watch the log for why shots land or miss.</p>`;
  }
  if (html !== lastForecastKey) { lastForecastKey = html; renderForecast(html); }
}

function showOverlay() {
  const ov = document.getElementById('overlay');
  if (state.phase === 'play') { ov.classList.add('hidden'); return; }
  ov.classList.remove('hidden');
  const title = document.getElementById('overlay-title');
  const text = document.getElementById('overlay-text');
  const btn = document.getElementById('overlay-btn');
  if (state.phase === 'campaign') {
    title.textContent = '🏆 Grove Saved!';
    text.innerHTML = `The Drowned Warden sinks beneath the roots.<br>
      Campaign complete in ${state.round} rounds — the fireflies return.`;
    btn.textContent = 'Play again ↻';
  } else if (state.phase === 'won') {
    title.textContent = '🏆 Map Won!';
    text.innerHTML = `${state.map.title} is clear in ${state.round} rounds.<br>The wardens press deeper into the grove…`;
    btn.textContent = 'Next map ▸';
  } else {
    title.textContent = '☠ The Grove Falls';
    text.innerHTML = 'Every warden is down. The tide takes the boardwalk —<br>but roots remember. Try again.';
    btn.textContent = 'Retry map ↻';
  }
}

function afterAction() {
  checkEnd(state);
  refresh(); showOverlay();
  if (state.phase === 'won' || state.phase === 'campaign') sfx.win();
  if (state.phase === 'lost') sfx.lose();
}

function finishHeroTurn() {
  endTurn(state);
  refresh(); showOverlay();
  maybeRunEnemy();
}

function maybeRunEnemy() {
  const u = activeUnit(state);
  if (state.phase !== 'play' || !u || u.side !== 'foe' || view.busy) return;
  view.busy = true; refresh();
  setTimeout(() => {
    const plan = planEnemyTurn(state, u);
    u.x = plan.moveTo.x; u.y = plan.moveTo.y;
    if (plan.moveTo.x !== state.startPos.x || plan.moveTo.y !== state.startPos.y) sfx.move();
    refresh();
    setTimeout(() => {
      if (plan.target && plan.target.alive) {
        const r = strike(state, u, plan.target);
        r.hit ? sfx.hit() : sfx.miss();
      } else {
        pushLog(state, `<b>${u.name}</b> advances through the ${terrainAt(state, u.x, u.y).name.toLowerCase()}.`);
      }
      view.busy = false;
      endTurn(state);
      refresh(); showOverlay();
      maybeRunEnemy();
    }, 620);
  }, 560);
}

function tryTile(x, y) {
  if (view.busy || state.phase !== 'play') return;
  const u = activeUnit(state);
  if (!u || u.side !== 'hero') return;
  const clicked = unitAt(state, x, y);
  view.inspected = clicked || null;
  if (state.armed) {
    if (u.id === 'pip' && dist(u, { x, y }) <= 3 && dist(u, { x, y }) > 0) {
      useAbility(state, u, { x, y }); state.armed = false; state.acted = true; sfx.ability();
      afterAction(); if (state.phase === 'play') finishHeroTurn(); return;
    }
    if (clicked && ((u.id === 'moss' && clicked.side === 'hero' && dist(u, clicked) <= 3)
        || (clicked.side === 'foe' && dist(u, clicked) <= (u.id === 'ondra' ? 3 : rangeOf(state, u))))) {
      useAbility(state, u, clicked); state.armed = false; state.acted = true;
      u.id === 'moss' ? sfx.heal() : sfx.hit();
      afterAction(); if (state.phase === 'play') finishHeroTurn(); return;
    }
    state.armed = false; refresh(); return;
  }
  if (clicked && clicked.side === 'foe' && !state.acted && dist(u, clicked) <= rangeOf(state, u)) {
    const r = strike(state, u, clicked);
    r.hit ? sfx.hit() : sfx.miss();
    state.acted = true;
    afterAction(); if (state.phase === 'play') finishHeroTurn(); return;
  }
  if (!state.moved && !state.acted && moveRange(state, u).has(key(x, y))) {
    u.x = x; u.y = y; state.moved = true; sfx.move();
    pushLog(state, `<b>${u.name}</b> moves to the ${terrainAt(state, x, y).name.toLowerCase()}.`);
    refresh(); return;
  }
  if (clicked) sfx.select();
  refresh();
}

function armAbility() {
  const u = activeUnit(state);
  if (!u || u.side !== 'hero' || state.acted || u.cooldown > 0 || view.busy) return;
  if (u.id === 'bram') {
    useAbility(state, u, null); state.acted = true; sfx.ability();
    afterAction(); if (state.phase === 'play') finishHeroTurn(); return;
  }
  state.armed = !state.armed; sfx.select(); refresh();
}

function tileFromEvent(e) {
  const r = canvas.getBoundingClientRect();
  const x = Math.floor((e.clientX - r.left) / r.width * COLS);
  const y = Math.floor((e.clientY - r.top) / r.height * ROWS);
  return (x >= 0 && y >= 0 && x < COLS && y < ROWS) ? { x, y } : null;
}
canvas.addEventListener('mousemove', e => { view.hover = tileFromEvent(e); view.cursor = view.hover; updateForecast(); });
canvas.addEventListener('click', e => { const t = tileFromEvent(e); if (t) tryTile(t.x, t.y); });

document.getElementById('btn-ability').addEventListener('click', armAbility);
document.getElementById('btn-wait').addEventListener('click', () => {
  const u = activeUnit(state);
  if (u && u.side === 'hero' && !view.busy && state.phase === 'play') {
    pushLog(state, `<b>${u.name}</b> waits, watching the water.`);
    finishHeroTurn();
  }
});
document.getElementById('btn-undo').addEventListener('click', () => {
  const u = activeUnit(state);
  if (u && state.moved && !state.acted && state.startPos) {
    u.x = state.startPos.x; u.y = state.startPos.y; state.moved = false; refresh();
  }
});
document.getElementById('overlay-btn').addEventListener('click', () => {
  const next = state.phase === 'won' ? state.mapIndex + 1
    : state.phase === 'campaign' ? 0 : state.mapIndex;
  state = newBattle(next);
  view.inspected = null; view.busy = false;
  pushLog(state, `<b>${state.map.title}</b> — ${state.map.objective}.`);
  refresh(); showOverlay(); maybeRunEnemy();
});

window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === 'arrowleft') view.cursor.x = Math.max(0, view.cursor.x - 1);
  else if (k === 'arrowright') view.cursor.x = Math.min(COLS - 1, view.cursor.x + 1);
  else if (k === 'arrowup') view.cursor.y = Math.max(0, view.cursor.y - 1);
  else if (k === 'arrowdown') view.cursor.y = Math.min(ROWS - 1, view.cursor.y + 1);
  else if (k === 'enter') { tryTile(view.cursor.x, view.cursor.y); return; }
  else if (k === '1') { armAbility(); return; }
  else if (k === ' ') { e.preventDefault(); document.getElementById('btn-wait').click(); return; }
  else if (k === 'u') { document.getElementById('btn-undo').click(); return; }
  else if (k === 'r') {
    state = newBattle(state.mapIndex); view.busy = false; view.inspected = null;
    refresh(); showOverlay(); return;
  } else if (k === 'm') { pushLog(state, sfx.toggleMute() ? 'Sound off.' : 'Sound on.'); refresh(); return; }
  else return;
  view.hover = { ...view.cursor };
  view.inspected = unitAt(state, view.cursor.x, view.cursor.y) || null;
  refresh();
});

// ---- Staged real-game states for the maker's screenshots (?shot=1..4) ----
function stageShot(n) {
  const hero = id => state.units.find(u => u.id === id);
  const foe = i => state.units.filter(u => u.side === 'foe')[i];
  const setTurn = u => { state.turnIdx = state.queue.indexOf(u.uid); state.moved = false; state.acted = false; state.startPos = { x: u.x, y: u.y }; };
  if (n === 1) { // Cover: mid-battle, archer on a stump, forecast on a husk in roots.
    state.round = 3;
    Object.assign(hero('bram'), { x: 5, y: 4, hp: 27 });
    Object.assign(hero('sela'), { x: 1, y: 1, hp: 22 });           // on high stump
    Object.assign(hero('pip'), { x: 4, y: 6, hp: 17 });
    Object.assign(hero('ondra'), { x: 6, y: 5, hp: 24 });
    Object.assign(hero('moss'), { x: 3, y: 4, hp: 24 });
    Object.assign(foe(0), { x: 4, y: 1, hp: 13 });                 // husk in roots cover
    Object.assign(foe(1), { x: 6, y: 4, hp: 20 });
    Object.assign(foe(2), { x: 9, y: 5, hp: 16 });
    Object.assign(foe(3), { x: 8, y: 7, hp: 11 });
    Object.assign(foe(4), { x: 8, y: 3, hp: 18 });
    Object.assign(foe(5), { x: 7, y: 6, hp: 9 });
    setTurn(hero('sela'));
    view.hover = { x: 4, y: 1 }; view.cursor = { x: 4, y: 1 };
    view.inspected = hero('sela');
    pushLog(state, '<b>Ondra</b> hits <b>Husk 2</b> for <b>10</b> — flanking +2 dmg, +10% hit.');
    pushLog(state, '<b>Spitter 6</b> misses <b>Bram</b> — rolled 81 vs 63% (roots cover −25% hit).', 'bad');
    pushLog(state, '<b>Sela</b> climbs the high stump: +1 range, +2 damage.');
  } else if (n === 2) { // Map 2: Pip's Glowburst armed over a cluster.
    state = newBattle(1); state.round = 2;
    Object.assign(hero('bram'), { x: 4, y: 4, hp: 30 });
    Object.assign(hero('sela'), { x: 1, y: 7, hp: 19 });
    Object.assign(hero('pip'), { x: 5, y: 5, hp: 20 });
    Object.assign(hero('ondra'), { x: 5, y: 3, hp: 27 });
    Object.assign(hero('moss'), { x: 3, y: 6, hp: 21 });
    Object.assign(foe(0), { x: 7, y: 4, hp: 14 });
    Object.assign(foe(1), { x: 8, y: 5, hp: 18 });
    Object.assign(foe(2), { x: 8, y: 6, hp: 10 });
    Object.assign(foe(3), { x: 9, y: 7, hp: 20 });
    Object.assign(foe(4), { x: 7, y: 5, hp: 8 });
    setTurn(hero('pip')); state.armed = true;
    view.hover = { x: 7, y: 5 }; view.cursor = { x: 7, y: 5 };
    view.inspected = hero('pip');
    state.fx.push({ kind: 'burst', x: 7, y: 5, color: '#7ef0c1', t: -0.55 });
    state.fx.push({ kind: 'burst', x: 8, y: 5, color: '#ffe066', t: -0.7 });
    pushLog(state, '<b>Ondra</b> hooks <b>Husk 5</b> out of the roots into the channel.', 'good');
    pushLog(state, '<b>Bram</b> raises <b>Rootwall</b> — nearby wardens +20% dodge.', 'good');
    pushLog(state, 'Three husks bunch in the channel. <b>Pip</b> grins.');
  } else if (n === 3) { // Map 3 boss fight, enemy turn, damage feedback flying.
    state = newBattle(2); state.round = 5;
    Object.assign(hero('bram'), { x: 6, y: 4, hp: 19, shielded: true });
    Object.assign(hero('sela'), { x: 2, y: 2, hp: 14 });
    Object.assign(hero('pip'), { x: 3, y: 6, hp: 12 });
    Object.assign(hero('ondra'), { x: 7, y: 3, hp: 21 });
    Object.assign(hero('moss'), { x: 4, y: 3, hp: 24 });
    Object.assign(foe(0), { x: 8, y: 4, hp: 31 });
    Object.assign(foe(1), { x: 8, y: 2, hp: 7 });
    Object.assign(foe(2), { x: 8, y: 6, hp: 20 });
    Object.assign(foe(5), { x: 7, y: 5, hp: 9 });
    setTurn(foe(0));
    view.inspected = foe(0); view.hover = { x: 8, y: 4 };
    state.fx.push({ kind: 'text', x: 8, y: 4, text: '-12', color: '#ffe066', t: -0.5 });
    state.fx.push({ kind: 'burst', x: 8, y: 4, color: '#e63946', t: -0.5 });
    state.fx.push({ kind: 'text', x: 6, y: 4, text: 'MISS', color: '#cfd8dc', t: -0.65 });
    pushLog(state, '<b>Sela</b> hits <b>Warden 1</b> for <b>12</b> — high stump +2 dmg, flanking +2 dmg.');
    pushLog(state, '<b>Warden 1</b> misses <b>Bram</b> — rolled 74 vs 68% (Rootwall −20% hit).', 'bad');
    pushLog(state, '<b>Moss</b> mends <b>Bram</b> for <b>11</b> HP.', 'good');
  } else if (n === 4) { // Victory over the boss map.
    state = newBattle(2); state.round = 7;
    Object.assign(hero('bram'), { x: 10, y: 4, hp: 16 });
    Object.assign(hero('sela'), { x: 2, y: 1, hp: 14 });
    Object.assign(hero('pip'), { x: 3, y: 7, hp: 12 });
    Object.assign(hero('ondra'), { x: 9, y: 2, hp: 18 });
    Object.assign(hero('moss'), { x: 10, y: 6, hp: 20 });
    state.units.filter(u => u.side === 'foe').forEach(u => { u.alive = false; u.hp = 0; });
    state.phase = 'campaign';
    setTurn(hero('ondra'));
    view.inspected = hero('ondra');
    pushLog(state, '<b>Ondra</b> fells <b>Warden 1</b> (10 dmg, flanking +2 dmg)!', 'good');
    pushLog(state, 'The grove is quiet. Fireflies rise over the boardwalk.', 'good');
  }
  refresh(); showOverlay();
}

const shot = Number(new URLSearchParams(location.search).get('shot'));
if (shot >= 1 && shot <= 4) stageShot(shot);
else {
  pushLog(state, `<b>${state.map.title}</b> — ${state.map.objective}.`);
  pushLog(state, 'Fastest unit acts first — watch the <b>turn order</b> rail.');
  refresh(); maybeRunEnemy();
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  state.fx = state.fx.filter(f => (f.t += dt * 0.9) < 1);
  state.units.forEach(u => { u.flash = Math.max(0, u.flash - dt * 2.2); u.lunge = Math.max(0, u.lunge - dt * 2.6); });
  drawBoard(ctx, state, view, now);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
