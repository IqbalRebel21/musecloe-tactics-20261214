// engine.js — battle state, movement ranges, damage forecasts, combat and enemy AI.
// No DOM here: the same rules drive the player, the AI and the staged screenshots.
import { COLS, ROWS, TERRAIN, HEROES, FOES, MAPS } from './data.js';

let uid = 1;
export const key = (x, y) => x + ',' + y;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const inGrid = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;

export function newBattle(mapIndex, rng = Math.random) {
  const map = MAPS[mapIndex];
  const units = [];
  HEROES.forEach((h, i) => units.push(makeUnit(h, 'hero', map.heroes[i][0], map.heroes[i][1])));
  map.foes.forEach(([kind, x, y], i) => {
    const f = FOES[kind];
    units.push(makeUnit({ ...f, id: kind + i, name: f.cls.split(' ').pop() + ' ' + (i + 1),
      ability: '—', abilityText: '', }, 'foe', x, y));
  });
  const state = { mapIndex, map, units, round: 1, queue: [], turnIdx: 0,
    phase: 'play', moved: false, acted: false, armed: false, log: [], rng,
    fx: [], banner: '', startPos: null };
  startRound(state);
  return state;
}

function makeUnit(def, side, x, y) {
  return { uid: uid++, ...def, side, x, y, maxHp: def.hp, cooldown: 0,
    shielded: false, alive: true, flash: 0, lunge: 0 };
}

export const terrainAt = (s, x, y) => TERRAIN[s.map.grid[y][x]];
export const unitAt = (s, x, y) => s.units.find(u => u.alive && u.x === x && u.y === y);
export const activeUnit = s => s.units.find(u => u.uid === s.queue[s.turnIdx]);
export const living = (s, side) => s.units.filter(u => u.alive && u.side === side);

/** Initiative: fastest first; ties go to heroes so the player opens ties. */
export function startRound(s) {
  s.queue = s.units.filter(u => u.alive)
    .sort((a, b) => b.speed - a.speed || (a.side === 'hero' ? -1 : 1))
    .map(u => u.uid);
  s.turnIdx = 0;
  beginTurn(s);
}

export function beginTurn(s) {
  const u = activeUnit(s);
  s.moved = false; s.acted = false; s.armed = false;
  s.startPos = u ? { x: u.x, y: u.y } : null;
  if (u) { u.shielded = false; if (u.cooldown > 0) u.cooldown--; }
}

/** Dijkstra over terrain costs; occupied tiles block, foes cannot be passed. */
export function moveRange(s, u) {
  const best = new Map([[key(u.x, u.y), 0]]);
  const frontier = [{ x: u.x, y: u.y, c: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.c - b.c);
    const cur = frontier.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inGrid(x, y)) continue;
      const t = terrainAt(s, x, y);
      if (t.blocked) continue;
      const occ = unitAt(s, x, y);
      if (occ && occ.uid !== u.uid) continue;
      const c = cur.c + t.cost;
      if (c > u.move || c >= (best.get(key(x, y)) ?? 99)) continue;
      best.set(key(x, y), c);
      frontier.push({ x, y, c });
    }
  }
  best.delete(key(u.x, u.y));
  return best;
}

export const rangeOf = (s, u) => u.range + (terrainAt(s, u.x, u.y).high ? 1 : 0);

/** Tiles a unit could strike from where it stands (for the red overlay). */
export function attackTiles(s, u, range = rangeOf(s, u)) {
  const tiles = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++)
    if (dist(u, { x, y }) <= range && dist(u, { x, y }) > 0) tiles.push({ x, y });
  return tiles;
}

function flanked(s, atk, def) {
  return s.units.some(u => u.alive && u.side === atk.side && u.uid !== atk.uid
    && dist(u, def) === 1 && Math.sign(u.x - def.x) === -Math.sign(atk.x - def.x)
    && Math.sign(u.y - def.y) === -Math.sign(atk.y - def.y) && dist(u, atk) > 1);
}

/** The forecast the player reads before committing: damage, hit chance, and why. */
export function forecast(s, atk, def, opts = {}) {
  const notes = [];
  let hit = 88, dmg = atk.dmg + (opts.bonusDmg || 0);
  const cover = terrainAt(s, def.x, def.y).cover || 0;
  if (cover && !opts.ignoreCover) { hit -= cover; notes.push('roots cover −25% hit'); }
  if (cover && opts.ignoreCover) notes.push('Piercing Reed ignores cover');
  if (def.shielded) { hit -= 20; notes.push('Rootwall −20% hit'); }
  if (terrainAt(s, atk.x, atk.y).high) { dmg += 2; notes.push('high stump +2 dmg'); }
  if (flanked(s, atk, def)) { dmg += 2; hit += 10; notes.push('flanking +2 dmg, +10% hit'); }
  if (terrainAt(s, def.x, def.y).high && !terrainAt(s, atk.x, atk.y).high) {
    hit -= 10; notes.push('target on high ground −10% hit');
  }
  return { dmg, hit: Math.max(30, Math.min(99, hit)), notes,
    lethal: dmg >= def.hp };
}

export function pushLog(s, html, cls = '') {
  s.log.push({ html, cls });
  if (s.log.length > 30) s.log.shift();
}

/** Resolve one strike; returns a log line that explains hits AND misses. */
export function strike(s, atk, def, opts = {}) {
  const f = forecast(s, atk, def, opts);
  atk.lunge = 1;
  const roll = Math.floor(s.rng() * 100) + 1;
  if (roll > f.hit) {
    const why = f.notes.length ? f.notes.join('; ') : 'the husk twisted aside';
    pushLog(s, `<b>${atk.name}</b> misses <b>${def.name}</b> — rolled ${roll} vs ${f.hit}% (${why}).`, 'bad');
    s.fx.push({ kind: 'text', x: def.x, y: def.y, text: 'MISS', color: '#cfd8dc', t: 0 });
    return { hit: false, dmg: 0 };
  }
  def.hp -= f.dmg; def.flash = 1;
  s.fx.push({ kind: 'text', x: def.x, y: def.y, text: '-' + f.dmg, color: '#ffe066', t: 0 });
  s.fx.push({ kind: 'burst', x: def.x, y: def.y, color: def.color, t: 0 });
  if (def.hp <= 0) {
    def.alive = false; def.hp = 0;
    pushLog(s, `<b>${atk.name}</b> fells <b>${def.name}</b> (${f.dmg} dmg${f.notes.length ? ', ' + f.notes.join('; ') : ''})!`, 'good');
  } else {
    pushLog(s, `<b>${atk.name}</b> hits <b>${def.name}</b> for <b>${f.dmg}</b>${f.notes.length ? ' — ' + f.notes.join('; ') : ''}.`);
  }
  checkEnd(s);
  return { hit: true, dmg: f.dmg };
}

export function checkEnd(s) {
  if (s.phase !== 'play') return;
  if (!living(s, 'foe').length) s.phase = s.mapIndex >= MAPS.length - 1 ? 'campaign' : 'won';
  else if (!living(s, 'hero').length) s.phase = 'lost';
}

/** Advance the initiative queue; dead units are skipped, rounds roll over. */
export function endTurn(s) {
  checkEnd(s);
  if (s.phase !== 'play') return;
  do { s.turnIdx++; } while (s.turnIdx < s.queue.length && !activeUnit(s)?.alive);
  if (s.turnIdx >= s.queue.length) { s.round++; startRound(s); return; }
  beginTurn(s);
}

/** Each hero's signature ability. Returns true when it consumed the action. */
export function useAbility(s, u, target) {
  if (u.cooldown > 0) return false;
  if (u.id === 'bram') {
    u.shielded = true;
    s.units.filter(a => a.alive && a.side === 'hero' && dist(a, u) <= 1)
      .forEach(a => { a.shielded = true; });
    pushLog(s, `<b>Bram</b> raises <b>Rootwall</b> — nearby wardens +20% dodge.`, 'good');
  } else if (u.id === 'sela' && target) {
    strike(s, u, target, { ignoreCover: true, bonusDmg: 3 });
  } else if (u.id === 'pip' && target) {
    const cells = [target, { x: target.x + 1, y: target.y }, { x: target.x - 1, y: target.y },
      { x: target.x, y: target.y + 1 }, { x: target.x, y: target.y - 1 }];
    pushLog(s, `<b>Pip</b> lobs a <b>Glowburst</b> flask!`, 'good');
    cells.forEach(c => {
      const v = inGrid(c.x, c.y) && unitAt(s, c.x, c.y);
      s.fx.push({ kind: 'burst', x: c.x, y: c.y, color: '#7ef0c1', t: 0 });
      if (v && v.side === 'foe') {
        v.hp -= 6; v.flash = 1;
        s.fx.push({ kind: 'text', x: v.x, y: v.y, text: '-6', color: '#7ef0c1', t: 0 });
        if (v.hp <= 0) { v.alive = false; v.hp = 0; pushLog(s, `Glowburst fells <b>${v.name}</b>!`, 'good'); }
      }
    });
    checkEnd(s);
  } else if (u.id === 'ondra' && target) {
    strike(s, u, target, {});
    if (target.alive) {
      const dx = Math.sign(u.x - target.x), dy = Math.sign(u.y - target.y);
      const nx = target.x + (Math.abs(u.x - target.x) >= Math.abs(u.y - target.y) ? dx : 0);
      const ny = target.y + (Math.abs(u.x - target.x) >= Math.abs(u.y - target.y) ? 0 : dy);
      if (inGrid(nx, ny) && !terrainAt(s, nx, ny).blocked && !unitAt(s, nx, ny)) {
        target.x = nx; target.y = ny;
        pushLog(s, `<b>Ondra</b> hooks and drags <b>${target.name}</b> off its ground.`, 'good');
      }
    }
  } else if (u.id === 'moss' && target) {
    const healed = Math.min(11, target.maxHp - target.hp);
    target.hp += healed;
    s.fx.push({ kind: 'text', x: target.x, y: target.y, text: '+' + healed, color: '#b8f26d', t: 0 });
    pushLog(s, `<b>Moss</b> mends <b>${target.name}</b> for <b>${healed}</b> HP.`, 'good');
  } else return false;
  u.cooldown = 3;
  return true;
}

/** Enemy AI: pick the best reachable strike (kill > damage > cover), else advance. */
export function planEnemyTurn(s, u) {
  const heroes = living(s, 'hero');
  const reach = moveRange(s, u);
  const spots = [{ x: u.x, y: u.y }, ...[...reach.keys()].map(k => {
    const [x, y] = k.split(',').map(Number); return { x, y };
  })];
  let best = null;
  for (const spot of spots) {
    const ghost = { ...u, x: spot.x, y: spot.y };
    const range = u.range + (terrainAt(s, spot.x, spot.y).high ? 1 : 0);
    for (const h of heroes) {
      if (dist(ghost, h) > range || dist(ghost, h) === 0) continue;
      const f = forecast(s, ghost, h);
      const score = f.dmg * f.hit / 100 + (f.lethal ? 40 : 0) - h.hp * 0.05
        + (terrainAt(s, spot.x, spot.y).cover ? 2 : 0);
      if (!best || score > best.score) best = { spot, target: h, score };
    }
  }
  if (best) return { moveTo: best.spot, target: best.target };
  // No strike reachable: advance toward the nearest hero, preferring cover.
  const near = heroes.slice().sort((a, b) => dist(u, a) - dist(u, b))[0];
  let spot = { x: u.x, y: u.y }, score = -1e9;
  for (const p of spots) {
    const v = -dist(p, near) * 10 + (terrainAt(s, p.x, p.y).cover ? 3 : 0)
      + (terrainAt(s, p.x, p.y).high ? 2 : 0);
    if (v > score) { score = v; spot = p; }
  }
  return { moveTo: spot, target: null };
}
