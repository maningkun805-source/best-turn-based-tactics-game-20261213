// render.js — drawing the battlefield: terrain, range overlays, unit figures
// with distinct silhouettes per class, HP bars and combat effects. All art is
// canvas shapes drawn in code; there are no image files. The sidebar and
// screens live in hud.js; this file owns everything inside the board frame.

import { BOARD_H, BOARD_W, BOARD_X, BOARD_Y, COLORS, COLS, ROWS, TILE } from './config.js';
import { tileHash } from './random.js';

export const tileCenter = (x, y) => ({
  x: BOARD_X + x * TILE + TILE / 2,
  y: BOARD_Y + y * TILE + TILE / 2,
});

const circle = (ctx, x, y, r, fill) => {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
};
const poly = (ctx, points, fill) => {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
};
const line = (ctx, x1, y1, x2, y2, stroke, width) => {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.stroke();
};
const roundRect = (ctx, x, y, w, h, r, fill, stroke) => {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
};

export function drawBackdrop(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, 800);
  g.addColorStop(0, '#241708');
  g.addColorStop(0.55, '#170f06');
  g.addColorStop(1, '#0d0803');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1280, 800);
  // Ember motes drifting in the dark around the board.
  for (let i = 0; i < 46; i++) {
    const x = tileHash(i, 7, 3) * 1280;
    const y = tileHash(i, 11, 5) * 800;
    ctx.globalAlpha = 0.12 + tileHash(i, 13, 9) * 0.3;
    circle(ctx, x, y, 1.4 + tileHash(i, 17, 2) * 1.8, '#ff9a4d');
  }
  ctx.globalAlpha = 1;
}

function drawTerrainTile(ctx, rows, x, y, t) {
  const px = BOARD_X + x * TILE;
  const py = BOARD_Y + y * TILE;
  const kind = rows[y][x];
  const checker = (x + y) % 2 === 0;
  if (kind === '~') {
    const g = ctx.createLinearGradient(px, py, px, py + TILE);
    g.addColorStop(0, '#1d5f8a');
    g.addColorStop(1, '#123f63');
    ctx.fillStyle = g;
    ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(170, 225, 255, 0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 20;
      const off = Math.sin(t * 1.6 + x * 1.7 + i * 2.1) * 4;
      ctx.beginPath();
      ctx.moveTo(px + 8 + off, wy);
      ctx.quadraticCurveTo(px + 24 + off, wy - 5, px + 40 + off, wy);
      ctx.quadraticCurveTo(px + 52 + off, wy + 4, px + 62 + off, wy);
      ctx.stroke();
    }
    return;
  }
  ctx.fillStyle = checker ? '#5d7d3a' : '#547236';
  ctx.fillRect(px, py, TILE, TILE);
  // Grass speckles, fixed per tile.
  ctx.fillStyle = 'rgba(255, 240, 180, 0.16)';
  for (let i = 0; i < 5; i++) {
    const sx = px + 6 + tileHash(x, y, i) * (TILE - 12);
    const sy = py + 6 + tileHash(x, y, i + 20) * (TILE - 12);
    ctx.fillRect(sx, sy, 3, 2);
  }
  if (kind === 'F') {
    const trees = [[20, 42, 1], [44, 36, 1.15], [32, 54, 0.9]];
    for (const [tx, ty, s] of trees) {
      line(ctx, px + tx, py + ty, px + tx, py + ty - 8 * s, '#5a3d20', 4);
      poly(ctx, [[px + tx - 13 * s, py + ty - 6 * s], [px + tx + 13 * s, py + ty - 6 * s], [px + tx, py + ty - 26 * s]], '#274d24');
      poly(ctx, [[px + tx - 10 * s, py + ty - 16 * s], [px + tx + 10 * s, py + ty - 16 * s], [px + tx, py + ty - 34 * s]], '#31602c');
    }
  } else if (kind === 'H') {
    ctx.fillStyle = '#8a7a4e';
    ctx.beginPath();
    ctx.ellipse(px + 34, py + 46, 28, 16, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#a08c5c';
    ctx.beginPath();
    ctx.ellipse(px + 34, py + 42, 20, 12, 0, Math.PI, 0);
    ctx.fill();
    line(ctx, px + 18, py + 40, px + 30, py + 30, 'rgba(255,246,210,0.7)', 2.5);
    line(ctx, px + 38, py + 30, px + 50, py + 40, 'rgba(90,74,40,0.6)', 2.5);
  } else if (kind === '=') {
    ctx.fillStyle = '#1d5f8a';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = '#9a6b3a';
    ctx.fillRect(px, py + 8, TILE, TILE - 16);
    ctx.strokeStyle = '#6e4a24';
    ctx.lineWidth = 2;
    for (let i = 1; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(px + i * (TILE / 6), py + 8);
      ctx.lineTo(px + i * (TILE / 6), py + TILE - 8);
      ctx.stroke();
    }
    ctx.fillStyle = '#7c5527';
    ctx.fillRect(px, py + 4, TILE, 6);
    ctx.fillRect(px, py + TILE - 10, TILE, 6);
  } else if (kind === 'K') {
    ctx.fillStyle = '#7d7f88';
    ctx.fillRect(px + 6, py + 12, TILE - 12, TILE - 16);
    ctx.fillStyle = '#92959f';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 6 + i * 15, py + 4, 9, 12);
    ctx.strokeStyle = 'rgba(40,42,52,0.55)';
    ctx.lineWidth = 1.5;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(px + 6, py + 12 + i * 13);
      ctx.lineTo(px + TILE - 6, py + 12 + i * 13);
      ctx.stroke();
    }
    // Banner over the gate.
    line(ctx, px + 34, py + 2, px + 34, py + 26, '#3a2a16', 3);
    poly(ctx, [[px + 34, py + 3], [px + 52, py + 8], [px + 34, py + 14]], '#c33b2e');
    ctx.fillStyle = '#2e2a33';
    ctx.beginPath();
    ctx.roundRect(px + 26, py + 38, 16, 22, 7);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(20, 32, 12, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

function drawOverlays(ctx, state, t) {
  const tileRect = (x, y, fill, edge) => {
    roundRect(ctx, BOARD_X + x * TILE + 3, BOARD_Y + y * TILE + 3, TILE - 6, TILE - 6, 8, fill, edge);
  };
  if (state.showDanger) {
    for (const k of state.danger) {
      const [x, y] = k.split(',').map(Number);
      tileRect(x, y, COLORS.dangerFill, null);
    }
  }
  for (const dest of state.moveTiles.values()) tileRect(dest.x, dest.y, COLORS.moveFill, COLORS.moveEdge);
  for (const k of state.attackTiles) {
    const [x, y] = k.split(',').map(Number);
    tileRect(x, y, COLORS.attackFill, COLORS.attackEdge);
  }
  for (const k of state.mendTiles) {
    const [x, y] = k.split(',').map(Number);
    tileRect(x, y, COLORS.healFill, 'rgba(170,255,200,0.95)');
  }
  if (state.hoverPath && state.hoverPath.length > 1) {
    ctx.fillStyle = 'rgba(255, 240, 190, 0.95)';
    for (const step of state.hoverPath.slice(1)) {
      const c = tileCenter(step.x, step.y);
      circle(ctx, c.x, c.y, 4.5, 'rgba(255,240,190,0.95)');
      circle(ctx, c.x, c.y, 2, '#8a6a3b');
    }
  }
  // Keyboard / mouse cursor.
  if (state.cursor && state.mode === 'playing') {
    const { x, y } = state.cursor;
    const px = BOARD_X + x * TILE;
    const py = BOARD_Y + y * TILE;
    const pulse = 2 + Math.sin(t * 5) * 1;
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 3;
    const c = 14;
    for (const [cx, cy, dx, dy] of [[px, py, 1, 1], [px + TILE, py, -1, 1], [px, py + TILE, 1, -1], [px + TILE, py + TILE, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * (c + pulse), cy + dy * pulse);
      ctx.lineTo(cx + dx * pulse, cy + dy * pulse);
      ctx.lineTo(cx + dx * pulse, cy + dy * (c + pulse));
      ctx.stroke();
    }
  }
}

const PALETTES = {
  player: { main: '#2f6fd0', dark: '#1d4a8f', trim: '#e8b64c', cloth: '#dfe9f5' },
  enemy: { main: '#b03030', dark: '#701c1c', trim: '#2b2b33', cloth: '#4a3a3a' },
};

/** One unit figure, centred at (x, y) with feet near y + 22. */
function drawFigure(ctx, unit, x, y, t) {
  const p = PALETTES[unit.team];
  const skin = unit.team === 'player' ? '#f2c79b' : '#c9a184';
  const bob = Math.sin(t * 2.4 + unit.id * 1.7) * 1.2;
  const s = unit.cls === 'warlord' ? 1.18 : unit.cls === 'brute' ? 1.1 : 1;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(s * unit.face, s);
  const body = (w, h, fill) => poly(ctx, [[-w, 20], [w, 20], [w * 0.72, 20 - h], [-w * 0.72, 20 - h]], fill);
  const head = (fill = skin) => circle(ctx, 0, -16, 8.5, fill);

  switch (unit.cls) {
    case 'knight': {
      body(13, 34, p.main);
      poly(ctx, [[-16, -6], [-4, -10], [-4, 16], [-10, 22], [-16, 14]], '#c8ccd6'); // shield
      poly(ctx, [[-13, -3], [-7, -5], [-7, 12], [-10, 16], [-13, 10]], p.dark);
      head('#d7dbe4');
      ctx.fillStyle = '#9aa1b0';
      ctx.fillRect(-8.5, -18, 17, 4);
      poly(ctx, [[-2, -25], [10, -30], [3, -21]], '#e8b64c'); // plume
      line(ctx, 10, -2, 22, -18, '#e8ecf4', 3.5); // sword
      line(ctx, 7, 1, 13, -5, '#8a6a3b', 3);
      break;
    }
    case 'archer':
    case 'stinger': {
      body(11, 32, unit.team === 'player' ? '#3d6b35' : '#5a2e35');
      poly(ctx, [[-11, -10], [0, -28], [11, -10], [7, -6], [-7, -6]], unit.team === 'player' ? '#2c5226' : '#40202a'); // hood
      head();
      ctx.beginPath(); // bow
      ctx.arc(13, -4, 15, -1.25, 1.25);
      ctx.strokeStyle = '#7c5527';
      ctx.lineWidth = 3.5;
      ctx.stroke();
      line(ctx, 17.5, -18, 17.5, 10, 'rgba(255,255,255,0.8)', 1.2);
      line(ctx, 2, -4, 20, -4, '#d9c69a', 2); // arrow
      break;
    }
    case 'mage':
    case 'hexer': {
      body(12, 34, unit.team === 'player' ? '#5b3a9e' : '#3d2450');
      head();
      poly(ctx, [[-13, -18], [13, -18], [2, -42]], unit.team === 'player' ? '#4a2f86' : '#2c1838'); // tall hat
      ctx.fillStyle = p.trim;
      ctx.fillRect(-13, -20, 26, 4);
      line(ctx, 13, 18, 16, -20, '#6e4a24', 3.5); // staff
      const glow = 5 + Math.sin(t * 4 + unit.id) * 1.2;
      circle(ctx, 16, -24, glow + 3, unit.team === 'player' ? 'rgba(255,150,60,0.35)' : 'rgba(190,90,255,0.35)');
      circle(ctx, 16, -24, glow, unit.team === 'player' ? '#ffb347' : '#c77dff');
      break;
    }
    case 'cavalry': {
      // Horse: body, neck, head, legs, tail; rider with lance above.
      ctx.fillStyle = '#8a5a33';
      ctx.beginPath();
      ctx.ellipse(0, 8, 21, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      poly(ctx, [[14, 2], [24, -12], [29, -8], [20, 6]], '#8a5a33');
      poly(ctx, [[22, -13], [33, -9], [31, -3], [21, -6]], '#75502c');
      poly(ctx, [[13, -2], [20, -14], [23, -13], [17, 0]], '#4a3018'); // mane
      for (const lx of [-15, -7, 9, 16]) line(ctx, lx, 14, lx + (lx > 0 ? 2 : -2), 26, '#75502c', 4.5);
      line(ctx, -20, 2, -27, 16, '#4a3018', 4.5); // tail
      ctx.fillStyle = p.main;
      ctx.fillRect(-9, -2, 17, 9); // saddle cloth
      body(9, 26, p.main);
      head('#d7dbe4');
      poly(ctx, [[-2, -25], [9, -29], [3, -20]], p.main);
      line(ctx, 8, -12, 30, -26, '#d9c69a', 3); // lance
      poly(ctx, [[30, -26], [22, -27], [27, -20]], p.trim); // pennant
      break;
    }
    case 'cleric':
    case 'acolyte': {
      body(12, 36, unit.team === 'player' ? '#e8e2d2' : '#3a3340');
      poly(ctx, [[-12, 20], [12, 20], [8, -14], [-8, -14]], unit.team === 'player' ? '#f4eedd' : '#463d52');
      ctx.fillStyle = unit.team === 'player' ? '#e8b64c' : '#8a4dff';
      ctx.fillRect(-2, -10, 4, 22);
      poly(ctx, [[-11, -10], [0, -26], [11, -10], [7, -6], [-7, -6]], unit.team === 'player' ? '#fff6dd' : '#2c2636');
      head();
      line(ctx, 14, 18, 14, -22, '#8a6a3b', 3.5); // staff
      ctx.fillStyle = unit.team === 'player' ? '#ffd970' : '#c77dff';
      ctx.fillRect(11, -30, 6, 14);
      ctx.fillRect(8, -26, 12, 5);
      break;
    }
    case 'brute':
    case 'warlord': {
      if (unit.cls === 'warlord') poly(ctx, [[-15, -12], [15, -12], [20, 22], [-20, 22]], '#38141a'); // cape
      body(16, 36, p.dark);
      ctx.fillStyle = '#5a5e6a';
      ctx.fillRect(-14, -12, 28, 12); // breastplate
      head('#8f96a5');
      poly(ctx, [[-9, -20], [-19, -30], [-6, -26]], '#e8e2d2'); // horns
      poly(ctx, [[9, -20], [19, -30], [6, -26]], '#e8e2d2');
      if (unit.cls === 'warlord') {
        ctx.fillStyle = '#e8b64c';
        ctx.fillRect(-8, -27, 16, 5);
        circle(ctx, 0, -24, 3, '#ff4d4d');
      }
      line(ctx, 14, 12, 20, -16, '#6e4a24', 4); // axe haft
      poly(ctx, [[20, -18], [33, -12], [31, 0], [19, -4]], '#c8ccd6'); // axe head
      break;
    }
    case 'skirmisher': {
      body(10, 30, '#4a3b52');
      head();
      poly(ctx, [[-10, -12], [0, -26], [10, -12], [6, -8], [-6, -8]], '#372b40');
      ctx.fillStyle = '#241c2c';
      ctx.fillRect(-7, -16, 14, 5); // mask
      line(ctx, 9, 2, 20, -8, '#e8ecf4', 3); // dagger
      line(ctx, -9, 4, -17, -4, '#e8ecf4', 3);
      break;
    }
    default:
      body(12, 32, p.main);
      head();
  }
  ctx.restore();
}

function drawUnit(ctx, state, unit, t) {
  if (unit.hp <= 0 && unit.deathT <= 0) return;
  const x = unit.px;
  const y = unit.py;
  ctx.save();
  if (unit.hp <= 0) ctx.globalAlpha = Math.max(0, unit.deathT);
  // Ground shadow and team ring.
  ctx.fillStyle = 'rgba(10, 16, 6, 0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y + 24, 22, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = unit.team === 'player' ? COLORS.player : COLORS.enemy;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(x, y + 23, 23, 8, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (state.selected === unit) {
    ctx.strokeStyle = `rgba(255, 217, 112, ${0.65 + Math.sin(t * 6) * 0.3})`;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(x, y + 23, 28, 10, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (state.targetable.has(unit.id)) {
    ctx.strokeStyle = `rgba(255, 90, 70, ${0.6 + Math.sin(t * 7) * 0.35})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y - 2, 27, 0, Math.PI * 2);
    ctx.stroke();
  }
  const lunge = unit.lungeT > 0 ? Math.sin((1 - unit.lungeT) * Math.PI) * 12 : 0;
  drawFigure(ctx, unit, x + unit.lungeDx * lunge, y + unit.lungeDy * lunge, t);
  if (unit.flashT > 0) {
    ctx.globalAlpha = Math.min(0.65, unit.flashT * 2.2);
    circle(ctx, x, y - 4, 24, '#ffffff');
    ctx.globalAlpha = unit.hp <= 0 ? Math.max(0, unit.deathT) : 1;
  }
  if (unit.acted && unit.hp > 0 && unit.team === 'player') {
    circle(ctx, x + 20, y - 26, 9, '#2c5226');
    ctx.fillStyle = '#b8f0a8';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✓', x + 20, y - 25);
  }
  if (unit.cls === 'warlord' && unit.hp > 0) {
    ctx.fillStyle = '#ffd970';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★', x, y - 46);
  }
  // HP bar with numbers, readable at thumbnail size.
  if (unit.hp > 0) {
    const w = 46;
    const frac = Math.max(0, unit.displayHp / unit.maxHp);
    roundRect(ctx, x - w / 2, y + 27, w, 9, 4, 'rgba(12,10,8,0.82)', 'rgba(255,240,200,0.5)');
    const barColor = frac > 0.5 ? '#58c94e' : frac > 0.25 ? '#e8b64c' : '#e84c3d';
    if (frac > 0) roundRect(ctx, x - w / 2 + 1, y + 28, (w - 2) * frac, 7, 3, barColor, null);
    ctx.fillStyle = '#fff6dd';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.ceil(unit.displayHp)}/${unit.maxHp}`, x, y + 31.5);
  }
  ctx.restore();
}

export function drawBoard(ctx, state, t) {
  // Wooden frame.
  roundRect(ctx, BOARD_X - 12, BOARD_Y - 12, BOARD_W + 24, BOARD_H + 24, 14, '#3a2712', '#8a6a3b');
  roundRect(ctx, BOARD_X - 5, BOARD_Y - 5, BOARD_W + 10, BOARD_H + 10, 10, null, 'rgba(232,182,76,0.45)');
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake * 8, (Math.random() - 0.5) * state.shake * 8);
  }
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) drawTerrainTile(ctx, state.rows, x, y, t);
  }
  drawOverlays(ctx, state, t);
  const sorted = [...state.units].sort((a, b) => a.py - b.py);
  for (const unit of sorted) drawUnit(ctx, state, unit, t);
  // Projectiles: arrows, ember bolts, mending light.
  for (const shot of state.projectiles) {
    const x = shot.x1 + (shot.x2 - shot.x1) * shot.t;
    const y = shot.y1 + (shot.y2 - shot.y1) * shot.t - Math.sin(shot.t * Math.PI) * 26;
    if (shot.kind === 'arrow') {
      const ang = Math.atan2(shot.y2 - shot.y1, shot.x2 - shot.x1);
      line(ctx, x - Math.cos(ang) * 11, y - Math.sin(ang) * 11, x, y, '#f0e2c0', 2.5);
    } else {
      const color = shot.kind === 'mend' ? '#8affb0' : shot.kind === 'hex' ? '#c77dff' : '#ffb347';
      ctx.globalAlpha = 0.35;
      circle(ctx, x, y, 10, color);
      ctx.globalAlpha = 1;
      circle(ctx, x, y, 5.5, color);
      circle(ctx, x, y, 2.5, '#fff6dd');
    }
  }
  // Floating combat text.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - f.t);
    ctx.font = `bold ${f.big ? 30 : 21}px system-ui, sans-serif`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(20,12,4,0.9)';
    const fy = f.y - f.t * 46;
    ctx.strokeText(f.text, f.x, fy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, fy);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

