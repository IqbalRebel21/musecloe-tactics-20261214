// render.js — canvas board art (terrain, overlays, unit silhouettes) + HUD panels.
import { COLS, ROWS, TILE } from './data.js';
import { terrainAt, activeUnit, moveRange, attackTiles, rangeOf, dist, key } from './engine.js';

const $ = id => document.getElementById(id);
// Deterministic per-tile decoration so the grove looks hand-placed, never flickers.
const hash = (x, y, n) => { let h = (x * 374761393 + y * 668265263 + n * 974634) >>> 0; h = (h ^ (h >> 13)) * 1274126177 >>> 0; return ((h ^ (h >> 16)) >>> 0) / 4294967295; };

function drawTerrain(ctx, s, time) {
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const px = x * TILE, py = y * TILE, t = s.map.grid[y][x];
    const checker = (x + y) % 2 === 0;
    if (t === 'w') {
      const g = ctx.createLinearGradient(px, py, px, py + TILE);
      g.addColorStop(0, '#1b7fb8'); g.addColorStop(1, '#0d4d7a');
      ctx.fillStyle = g; ctx.fillRect(px, py, TILE, TILE);
      ctx.strokeStyle = 'rgba(190,240,255,.55)'; ctx.lineWidth = 2;
      for (let i = 0; i < 2; i++) {
        const wy = py + 18 + i * 28 + Math.sin(time / 700 + x + i * 2) * 2;
        ctx.beginPath(); ctx.moveTo(px + 8, wy);
        ctx.quadraticCurveTo(px + 24, wy - 6, px + 40, wy);
        ctx.quadraticCurveTo(px + 52, wy + 5, px + 62, wy); ctx.stroke();
      }
    } else if (t === 'm') {
      ctx.fillStyle = checker ? '#77552f' : '#6d4c2a'; ctx.fillRect(px, py, TILE, TILE);
      ctx.fillStyle = 'rgba(46,30,14,.5)';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.ellipse(px + 12 + hash(x, y, i) * 44, py + 12 + hash(x, y, i + 9) * 44, 8, 4, hash(x, y, i) * 3, 0, 7);
        ctx.fill();
      }
    } else {
      // Moonlit grove floor with a worn boardwalk strip through each tile.
      const g = ctx.createLinearGradient(px, py, px, py + TILE);
      g.addColorStop(0, checker ? '#2f7d5f' : '#2a7357');
      g.addColorStop(1, checker ? '#256b50' : '#216147');
      ctx.fillStyle = g; ctx.fillRect(px, py, TILE, TILE);
      ctx.fillStyle = 'rgba(190,140,84,.5)';
      ctx.fillRect(px + 4, py + 26, TILE - 8, 7); ctx.fillRect(px + 4, py + 38, TILE - 8, 7);
      ctx.fillStyle = 'rgba(60,36,12,.5)';
      [29.5, 41.5].forEach(dy => { ctx.beginPath(); ctx.arc(px + 10, py + dy, 1.8, 0, 7); ctx.arc(px + TILE - 10, py + dy, 1.8, 0, 7); ctx.fill(); });
      // Grass tufts + fireflies on the grove floor.
      ctx.strokeStyle = '#57b06e'; ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const gx = px + 8 + hash(x, y, i + 20) * 52, gy = py + 8 + hash(x, y, i + 30) * 52;
        ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 8);
        ctx.moveTo(gx, gy); ctx.lineTo(gx + 3, gy - 9); ctx.stroke();
      }
      if (hash(x, y, 77) > 0.72) {
        const fx = px + 14 + hash(x, y, 78) * 40, fy = py + 12 + hash(x, y, 79) * 40 + Math.sin(time / 500 + x * 3 + y) * 3;
        ctx.fillStyle = 'rgba(255,240,150,.95)';
        ctx.beginPath(); ctx.arc(fx, fy, 2.6, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(255,240,150,.25)';
        ctx.beginPath(); ctx.arc(fx, fy, 7, 0, 7); ctx.fill();
      }
    }
    if (t === 'r') { // Mangrove roots arching over the tile = cover.
      ctx.strokeStyle = '#4a2f18'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(px + 4, py + TILE - 4);
      ctx.quadraticCurveTo(px + 22, py + 8, px + 40, py + TILE - 4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(px + 26, py + TILE - 2);
      ctx.quadraticCurveTo(px + 48, py + 6, px + TILE - 4, py + TILE - 8); ctx.stroke();
      ctx.fillStyle = '#2e9e57';
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.ellipse(px + 14 + hash(x, y, i + 40) * 42, py + 8 + hash(x, y, i + 50) * 18, 9, 5, hash(x, y, i) * 3, 0, 7);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(6,40,26,.75)';
      ctx.beginPath(); ctx.roundRect(px + 3, py + TILE - 17, 44, 14, 4); ctx.fill();
      ctx.fillStyle = '#d9ffd9'; ctx.font = '900 10px Georgia'; ctx.textAlign = 'left';
      ctx.fillText('COVER', px + 7, py + TILE - 6);
    }
    if (t === 's') { // High stump with growth rings + up arrow.
      ctx.fillStyle = '#7c5227'; ctx.beginPath();
      ctx.ellipse(px + 34, py + 40, 27, 20, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#c99a5b'; ctx.beginPath();
      ctx.ellipse(px + 34, py + 32, 27, 18, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#9a6b3d'; ctx.lineWidth = 2;
      [18, 11, 5].forEach(r => { ctx.beginPath(); ctx.ellipse(px + 34, py + 32, r, r * 0.62, 0, 0, 7); ctx.stroke(); });
      ctx.fillStyle = 'rgba(70,44,10,.8)';
      ctx.beginPath(); ctx.roundRect(px + TILE - 47, py + TILE - 17, 44, 14, 4); ctx.fill();
      ctx.fillStyle = '#fff3c4'; ctx.font = '900 10px Georgia'; ctx.textAlign = 'center';
      ctx.fillText('▲ HIGH', px + TILE - 25, py + TILE - 6);
    }
    ctx.strokeStyle = 'rgba(4,24,20,.55)'; ctx.lineWidth = 1.5;
    ctx.strokeRect(px + 0.75, py + 0.75, TILE - 1.5, TILE - 1.5);
  }
}

function drawOverlays(ctx, s, view) {
  const u = activeUnit(s);
  if (!u || s.phase !== 'play') return;
  if (u.side === 'hero' && !s.moved && !s.acted) {
    for (const k of moveRange(s, u).keys()) {
      const [x, y] = k.split(',').map(Number);
      ctx.fillStyle = 'rgba(70,190,255,.26)';
      ctx.fillRect(x * TILE + 3, y * TILE + 3, TILE - 6, TILE - 6);
      ctx.strokeStyle = 'rgba(150,225,255,.95)'; ctx.lineWidth = 2;
      ctx.strokeRect(x * TILE + 4, y * TILE + 4, TILE - 8, TILE - 8);
      ctx.fillStyle = 'rgba(220,245,255,.9)';
      ctx.beginPath(); ctx.arc(x * TILE + 34, y * TILE + 34, 4, 0, 7); ctx.fill();
    }
  }
  if (!s.acted) { // Attack ring: red corners only, board stays readable.
    const range = s.armed && u.id === 'pip' ? 3 : s.armed && u.id === 'moss' ? 3
      : s.armed && u.id === 'ondra' ? 3 : rangeOf(s, u);
    for (const t of attackTiles(s, u, range)) {
      const px = t.x * TILE, py = t.y * TILE;
      ctx.strokeStyle = s.armed ? 'rgba(255,224,102,.95)' : 'rgba(255,90,90,.8)';
      ctx.lineWidth = 3; const L = 13;
      ctx.beginPath();
      [[px + 4, py + 4, 1, 1], [px + TILE - 4, py + 4, -1, 1],
       [px + 4, py + TILE - 4, 1, -1], [px + TILE - 4, py + TILE - 4, -1, -1]]
        .forEach(([cx, cy, sx, sy]) => {
          ctx.moveTo(cx + sx * L, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + sy * L);
        });
      ctx.stroke();
    }
  }
  if (view.hover) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.strokeRect(view.hover.x * TILE + 2, view.hover.y * TILE + 2, TILE - 4, TILE - 4);
  }
  if (view.cursor) {
    ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 3; ctx.setLineDash([7, 5]);
    ctx.strokeRect(view.cursor.x * TILE + 2, view.cursor.y * TILE + 2, TILE - 4, TILE - 4);
    ctx.setLineDash([]);
  }
  // Active unit pulse ring.
  const pulse = 3 + Math.sin(performance.now() / 220) * 1.6;
  ctx.strokeStyle = u.side === 'hero' ? '#ffe066' : '#ff5964'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(u.x * TILE + 34, u.y * TILE + 36, 29 + pulse, 0, 7); ctx.stroke();
}

function drawUnit(ctx, s, u, time) {
  const cx = u.x * TILE + 34, bob = Math.sin(time / 480 + u.uid * 1.7) * 1.6;
  const cy = u.y * TILE + 40 + bob;
  const lunge = u.lunge > 0 ? Math.sin(u.lunge * Math.PI) * 7 : 0;
  ctx.save(); ctx.translate(cx + (u.side === 'hero' ? lunge : -lunge), cy);
  ctx.scale(0.94, 0.94);
  // Shadow + team base ring.
  ctx.fillStyle = 'rgba(0,0,0,.38)';
  ctx.beginPath(); ctx.ellipse(0, 26 - bob, 24, 8, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = u.side === 'hero' ? '#57c7ff' : '#ff5964'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(0, 24 - bob, 25, 9, 0, 0, 7); ctx.stroke();
  const body = u.flash > 0.4 ? '#ffffff' : u.color;
  ctx.fillStyle = body; ctx.strokeStyle = u.dark; ctx.lineWidth = 3;
  const cls = u.cls;
  if (cls === 'Rootguard') { // Broad shield silhouette.
    ctx.beginPath(); ctx.moveTo(-17, -16); ctx.lineTo(17, -16); ctx.lineTo(15, 8);
    ctx.quadraticCurveTo(0, 24, -15, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#eaf6ff'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(0, 14); ctx.moveTo(-11, -4); ctx.lineTo(11, -4); ctx.stroke();
  } else if (cls === 'Heron Archer') { // Tall hood + big bow.
    ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(14, 18); ctx.lineTo(-14, 18); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#7c4a12'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(17, -2, 19, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(23, -20); ctx.lineTo(23, 16); ctx.stroke();
  } else if (cls === 'Firefly Alchemist') { // Round flask body + glow jar.
    ctx.beginPath(); ctx.arc(0, 2, 17, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff7ae'; ctx.beginPath(); ctx.arc(16, -14, 9, 0, 7); ctx.fill();
    ctx.strokeStyle = u.dark; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#0f6b4a'; ctx.font = '900 13px Georgia'; ctx.textAlign = 'center';
    ctx.fillText('✦', 16, -9);
  } else if (cls === 'Spearfisher') { // Slim body + long spear diagonal.
    ctx.beginPath(); ctx.ellipse(0, 2, 12, 19, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#e8f6ff'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-16, 18); ctx.lineTo(20, -24); ctx.stroke();
    ctx.fillStyle = '#e8f6ff';
    ctx.beginPath(); ctx.moveTo(20, -28); ctx.lineTo(27, -18); ctx.lineTo(15, -17); ctx.closePath(); ctx.fill();
  } else if (cls === 'Mudmender') { // Leaf cloak.
    ctx.beginPath(); ctx.moveTo(0, -25);
    ctx.quadraticCurveTo(20, -4, 13, 19); ctx.quadraticCurveTo(0, 12, -13, 19);
    ctx.quadraticCurveTo(-20, -4, 0, -25); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2e7d43'; ctx.font = '900 17px Georgia'; ctx.textAlign = 'center';
    ctx.fillText('✚', 0, 8);
  } else if (cls === 'Brine Husk') { // Crab shell + claws.
    ctx.beginPath(); ctx.ellipse(0, 4, 21, 15, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(-21, -9, 9, 0, 7); ctx.arc(21, -9, 9, 0, 7); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = u.dark; ctx.lineWidth = 3;
    [-14, 0, 14].forEach(dx => { ctx.beginPath(); ctx.moveTo(dx, 15); ctx.lineTo(dx * 1.5, 24); ctx.stroke(); });
  } else if (cls === 'Silt Spitter') { // Spiral shell.
    ctx.beginPath(); ctx.arc(0, 3, 18, 0, 7); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = u.dark; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(0, 3, 11, 0.4, 5.4); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 3, 5, 0.4, 5.4); ctx.stroke();
  } else if (cls === 'Root Lurker') { // Low lizard + tail.
    ctx.beginPath(); ctx.ellipse(0, 8, 22, 11, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = body; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(-20, 10); ctx.quadraticCurveTo(-32, 2, -26, -12); ctx.stroke();
    ctx.fillStyle = u.dark;
    [-10, 0, 10].forEach(dx => { ctx.beginPath(); ctx.moveTo(dx - 5, -1); ctx.lineTo(dx, -13); ctx.lineTo(dx + 5, -1); ctx.fill(); });
  } else { // Drowned Warden boss: crowned, halberd, bigger.
    ctx.scale(1.18, 1.18);
    ctx.beginPath(); ctx.moveTo(-16, 20); ctx.lineTo(-12, -14); ctx.lineTo(12, -14); ctx.lineTo(16, 20); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.moveTo(-13, -14); ctx.lineTo(-13, -25); ctx.lineTo(-6, -17);
    ctx.lineTo(0, -27); ctx.lineTo(6, -17); ctx.lineTo(13, -25); ctx.lineTo(13, -14); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#e8f6ff'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(19, 20); ctx.lineTo(19, -22); ctx.stroke();
    ctx.fillStyle = '#e8f6ff';
    ctx.beginPath(); ctx.moveTo(19, -26); ctx.lineTo(29, -14); ctx.lineTo(19, -8); ctx.closePath(); ctx.fill();
  }
  // Face.
  ctx.fillStyle = '#12222b';
  ctx.beginPath(); ctx.arc(-6, -6, 2.8, 0, 7); ctx.arc(6, -6, 2.8, 0, 7); ctx.fill();
  if (u.shielded) {
    ctx.strokeStyle = 'rgba(140,220,255,.9)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 27, 0, 7); ctx.stroke();
  }
  ctx.restore();
  // Name + HP bar above the token, always readable.
  ctx.font = '900 13px Georgia'; ctx.textAlign = 'center';
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(3,18,24,.9)';
  const label = u.side === 'hero' ? u.name : u.cls.replace('Brine ', '').replace('Silt ', '').replace('Root ', '').replace('Drowned ', '');
  ctx.strokeText(label, cx, u.y * TILE + 13);
  ctx.fillStyle = '#fff'; ctx.fillText(label, cx, u.y * TILE + 13);
  const w = 46, frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillRect(cx - w / 2 - 1, u.y * TILE + 16, w + 2, 9);
  ctx.fillStyle = frac > 0.5 ? '#37e08b' : frac > 0.25 ? '#ffd166' : '#ff5964';
  ctx.fillRect(cx - w / 2, u.y * TILE + 17, w * frac, 7);
  ctx.font = '900 11px Georgia'; ctx.fillStyle = '#fff';
  ctx.strokeText(u.hp + '', cx, u.y * TILE + 24.5);
  ctx.fillText(u.hp + '', cx, u.y * TILE + 24.5);
}

export function drawBoard(ctx, s, view, time) {
  ctx.clearRect(0, 0, COLS * TILE, ROWS * TILE);
  drawTerrain(ctx, s, time);
  drawOverlays(ctx, s, view);
  const sorted = s.units.filter(u => u.alive).sort((a, b) => a.y - b.y);
  sorted.forEach(u => drawUnit(ctx, s, u, time));
  // Floating damage / heal / miss text + bursts.
  for (const f of s.fx) {
    const cx = f.x * TILE + 34, cy = f.y * TILE + 30 - f.t * 34;
    if (f.kind === 'text') {
      ctx.globalAlpha = Math.max(0, 1 - f.t);
      ctx.font = '900 27px Georgia'; ctx.textAlign = 'center';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(3,18,24,.92)';
      ctx.strokeText(f.text, cx, cy); ctx.fillStyle = f.color; ctx.fillText(f.text, cx, cy);
      ctx.globalAlpha = 1;
    } else {
      ctx.globalAlpha = Math.max(0, 0.75 - f.t);
      ctx.strokeStyle = f.color; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(cx, f.y * TILE + 34, 8 + f.t * 30, 0, 7); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  // Vignette moonlight.
  const v = ctx.createRadialGradient(408, 280, 240, 408, 306, 640);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(2,12,20,.42)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);
}

export function renderHud(s, view) {
  $('mission-title').textContent = s.map.title;
  $('objective').textContent = s.map.objective;
  $('round-num').textContent = s.round;
  const u = activeUnit(s);
  $('phase-banner').textContent = s.phase === 'won' || s.phase === 'campaign' ? '🏆 Victory!'
    : s.phase === 'lost' ? 'The grove falls…'
    : u?.side === 'hero' ? (s.armed ? '✦ ' + u.ability + ' — pick a target' : '▶ ' + u.name + ' to act')
    : '☠ Enemy turn…';
  // Turn-order rail: the whole initiative queue, active chip lit.
  $('turn-rail').innerHTML = s.queue.map((uid, i) => {
    const t = s.units.find(x => x.uid === uid);
    if (!t) return '';
    const cls = ['turn-chip', t.side === 'foe' ? 'enemy' : '',
      i === s.turnIdx ? 'active' : '', i < s.turnIdx || !t.alive ? 'done' : ''].join(' ');
    return `<div class="${cls}"><div class="face">${t.face}</div><div class="nm">${t.name.split(' ')[0]}</div><div class="hp">${t.alive ? '♥ ' + t.hp : '✕ down'}</div></div>`;
  }).join('');
  const shown = view.inspected || u;
  if (shown) {
    $('unit-card').innerHTML = `
      <div class="cls">${shown.side === 'hero' ? 'Warden' : 'Enemy'} · ${shown.cls} · ${terrainAt(s, shown.x, shown.y).name}</div>
      <h2>${shown.face} ${shown.name}</h2>
      <div class="hpbar"><i style="width:${Math.max(0, shown.hp / shown.maxHp * 100)}%"></i></div>
      <div class="stat-row">
        <div class="stat"><b>${shown.hp}/${shown.maxHp}</b><span>HP</span></div>
        <div class="stat"><b>${shown.move}</b><span>MOVE</span></div>
        <div class="stat"><b>${rangeOf(s, shown)}</b><span>RANGE</span></div>
        <div class="stat"><b>${shown.dmg}</b><span>DAMAGE</span></div>
        <div class="stat"><b>${shown.speed}</b><span>SPEED</span></div>
      </div>
      <p><b>${shown.weapon}</b> — ${shown.blurb}</p>
      ${shown.side === 'hero' ? `<p>✦ <b>${shown.ability}</b>${shown.cooldown ? ' (ready in ' + shown.cooldown + ')' : ' (ready)'}: ${shown.abilityText.split(': ')[1] || ''}</p>` : ''}`;
  }
  $('log').innerHTML = s.log.slice(-7).map(l => `<div class="${l.cls}">${l.html}</div>`).join('');
  const canAct = u && u.side === 'hero' && s.phase === 'play' && !view.busy;
  $('btn-ability').disabled = !canAct || s.acted || u.cooldown > 0;
  $('btn-ability').textContent = u && u.side === 'hero' ? `✦ ${u.ability} [1]` : '✦ Ability [1]';
  $('btn-ability').classList.toggle('armed', !!s.armed);
  $('btn-wait').disabled = !canAct;
  $('btn-undo').disabled = !canAct || !s.moved || s.acted;
}

export function renderForecast(html) { $('forecast-card').innerHTML = html; }
export { key, dist };
