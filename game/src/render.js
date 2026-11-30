// Salt & Thunder renderer — fresh paint for the rebuild. No flat fills: every
// surface is a gradient with a highlight, a shadow and texture strokes. Titles
// are bold Georgia serif with a gold gradient, dark outline and emboss.
import { GOODS, HORIZON_Y, ISLANDS, VIEW_H, VIEW_W } from './config.js';
import { arcPoints } from './cannons.js';
import { drawShipSprite } from './ship-sprites.js';
import { drawSmoke } from './cannon-smoke.js';
import { formatClock, sailEfficiency } from './sea.js';
import { drawCannonArc, drawIsland, drawTradePanel, paintSunsetSky, placeLabel } from './scene-match.js';

const SERIF = 'Georgia, "Times New Roman", serif';

// Camera: the Kestrel sits near screen centre; scale shrinks toward the horizon
// so far ships read as distant.
export function worldToScreen(world, x, y) {
  const px = world.player.x;
  const py = world.player.y;
  const sy = 260 + (y - py) * 0.55;
  const f = 0.62 + 0.38 * Math.max(0, Math.min(1, sy / VIEW_H));
  const scale = 0.72 * f;
  return { x: 640 + (x - px) * scale, y: sy, scale };
}

function goldTitle(ctx, text, x, y, size, align = 'center') {
  ctx.save();
  ctx.font = `bold ${size}px ${SERIF}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  // Emboss: a light offset copy behind the gold face.
  ctx.fillStyle = 'rgba(255,244,200,0.85)';
  ctx.fillText(text, x + 1.5, y - 1.5);
  const g = ctx.createLinearGradient(x - 200, y - size / 2, x + 200, y + size / 2);
  g.addColorStop(0, '#ffe98a');
  g.addColorStop(0.45, '#f7c948');
  g.addColorStop(0.6, '#d99a1f');
  g.addColorStop(1, '#ffdf6b');
  ctx.fillStyle = g;
  ctx.fillText(text, x, y);
  ctx.lineWidth = Math.max(1.5, size / 16);
  ctx.strokeStyle = '#3a2408';
  ctx.strokeText(text, x, y);
  ctx.restore();
}

function ink(ctx, text, x, y, font, color = '#2c2416', align = 'left') {
  ctx.save();
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
  ctx.restore();
}

function navyPanel(ctx, x, y, w, h) {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, '#12294d');
  g.addColorStop(0.5, '#0d1f3c');
  g.addColorStop(1, '#081426');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(240,210,130,0.85)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x + 2.5, y + 2.5, w - 5, h - 5, 3);
  ctx.stroke();
}

function parchmentPanel(ctx, x, y, w, h) {
  drawTradePanel(ctx, x, y, w, h, '');
}

function bar(ctx, x, y, w, h, frac, fill, label, value, labelColor) {
  ctx.save();
  ctx.fillStyle = '#1a1208';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 2);
  ctx.fill();
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, fill);
  g.addColorStop(1, '#00000055');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(x + 1, y + 1, Math.max(2, (w - 2) * Math.max(0, Math.min(1, frac))), h - 2, 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(x + 1, y + 1, Math.max(2, (w - 2) * Math.max(0, Math.min(1, frac))), 2);
  if (label) ink(ctx, label, x, y - 3, `bold 9px ${SERIF}`, labelColor || '#f4e3b2');
  if (value !== undefined) ink(ctx, String(value), x + w + 4, y + h - 2, `bold 10px ${SERIF}`, labelColor || '#f4e3b2');
  ctx.restore();
}

function windName(angle) {
  const deg = (Math.atan2(Math.cos(angle), -Math.sin(angle)) * 180 / Math.PI + 360) % 360;
  const names = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  return names[Math.round(deg / 22.5) % 16];
}

function rankFor(gold) {
  if (gold >= 800) return 'SEA WOLF';
  if (gold >= 600) return 'CORSAIR';
  if (gold >= 300) return 'RAIDER';
  return 'DECKHAND';
}

function dayOf(world) {
  return 1 + Math.floor(world.time / 240);
}

function bellsOf(world) {
  return 1 + Math.floor((world.time % 240) / 30);
}

// ---- The sea scene -------------------------------------------------------
function drawSea(ctx, world) {
  const sea = world.sea;
  paintSunsetSky(ctx, VIEW_W, HORIZON_Y, sea.time);
  // Sea: deep teal near the bottom, darker and colder toward the horizon.
  const seaGrad = ctx.createLinearGradient(0, HORIZON_Y, 0, VIEW_H);
  seaGrad.addColorStop(0, '#2e7f8a');
  seaGrad.addColorStop(0.35, '#1f6a72');
  seaGrad.addColorStop(0.7, '#15505c');
  seaGrad.addColorStop(1, '#0d3a46');
  ctx.fillStyle = seaGrad;
  ctx.fillRect(0, HORIZON_Y, VIEW_W, VIEW_H - HORIZON_Y);
  // Sun glitter on the water under the sun.
  const glitter = ctx.createRadialGradient(794, 200, 4, 794, 200, 260);
  glitter.addColorStop(0, 'rgba(255,210,120,0.35)');
  glitter.addColorStop(1, 'rgba(255,210,120,0)');
  ctx.fillStyle = glitter;
  ctx.fillRect(500, HORIZON_Y, 600, VIEW_H - HORIZON_Y);
  // Wave highlight strokes, drifting with time.
  ctx.lineWidth = 1.5;
  for (const wave of sea.waves) {
    const p = worldToScreen(world, wave.x, wave.y);
    if (p.x < -80 || p.x > VIEW_W + 80 || p.y < HORIZON_Y - 4 || p.y > VIEW_H + 10) continue;
    const bob = Math.sin(sea.time * wave.speed + wave.phase) * 2;
    const alpha = 0.14 + 0.12 * Math.abs(Math.sin(sea.time * 0.5 + wave.phase));
    ctx.strokeStyle = `rgba(190,235,225,${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.moveTo(p.x - wave.len * p.scale, p.y + bob);
    ctx.quadraticCurveTo(p.x, p.y + bob - 3, p.x + wave.len * p.scale, p.y + bob);
    ctx.stroke();
    if (wave.len > 56) {
      ctx.strokeStyle = `rgba(255,255,255,${(alpha * 0.7).toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(p.x - wave.len * p.scale * 0.4, p.y + bob + 4);
      ctx.lineTo(p.x + wave.len * p.scale * 0.4, p.y + bob + 4);
      ctx.stroke();
    }
  }
  // Islands, wreck, reef and the treasure isle.
  for (const isle of ISLANDS) {
    const p = worldToScreen(world, isle.x, isle.y);
    if (p.x < -220 || p.x > VIEW_W + 120 || p.y < HORIZON_Y - 20 || p.y > VIEW_H + 40) continue;
    const r = Math.max(18, 52 * p.scale);
    if (isle.kind === 'reef') {
      ctx.fillStyle = 'rgba(20,40,40,0.55)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r * 1.3, r * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(230,240,220,0.7)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r * 1.3, r * 0.5, 0, 0.2, Math.PI * 0.9);
      ctx.stroke();
      placeLabel(ctx, p.x, p.y - r * 0.5 - 12, isle.name);
    } else {
      drawIsland(ctx, p.x, p.y, r, '', isle.kind);
      placeLabel(ctx, p.x, p.y + r * 0.62 + 12, isle.name);
      if (isle.kind === 'wreck') placeLabel(ctx, p.x, p.y + r * 0.62 + 28, 'SALVAGE: 120 GOLD', { bg: 'rgba(90,40,10,0.85)', color: '#ffd24a' });
      if (isle.kind === 'treasure') placeLabel(ctx, p.x, p.y + r * 0.62 + 28, 'GOAL: 800 GOLD', { bg: 'rgba(90,40,10,0.85)', color: '#ffd24a' });
    }
  }
  // Squalls: shaded storm cloud blobs.
  for (const sq of sea.squalls) {
    const p = worldToScreen(world, sq.x, sq.y);
    const r = sq.r * p.scale;
    const g = ctx.createRadialGradient(p.x, p.y - r * 0.3, r * 0.1, p.x, p.y, r);
    g.addColorStop(0, 'rgba(120,128,140,0.85)');
    g.addColorStop(0.7, 'rgba(80,88,102,0.75)');
    g.addColorStop(1, 'rgba(60,66,80,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Whirlpool: a dark spiral with a white rim.
  const wp = worldToScreen(world, sea.whirlpool.x, sea.whirlpool.y);
  if (wp.y > HORIZON_Y) {
    const wr = 34 * wp.scale + 10;
    ctx.strokeStyle = 'rgba(240,250,250,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let a = 0; a < Math.PI * 5; a += 0.3) {
      const rr = wr * (1 - a / (Math.PI * 5.4));
      const xx = wp.x + Math.cos(a + sea.time * 1.5) * rr;
      const yy = wp.y + Math.sin(a + sea.time * 1.5) * rr * 0.45;
      if (a === 0) ctx.moveTo(xx, yy);
      else ctx.lineTo(xx, yy);
    }
    ctx.stroke();
    placeLabel(ctx, wp.x, wp.y - wr - 10, 'WHIRLPOOL');
  }
  drawGorm(ctx, world);
  drawSeaFill(ctx, world);
}

function drawGorm(ctx, world) {
  const gorm = world.sea.gorm;
  const p = worldToScreen(world, gorm.x, gorm.y);
  if (gorm.state === 'deep') {
    if (gorm.depth < 50 && p.y > HORIZON_Y - 10) {
      // A fin cutting the water.
      const fin = ctx.createLinearGradient(p.x, p.y - 26, p.x, p.y + 4);
      fin.addColorStop(0, '#274b52');
      fin.addColorStop(1, '#0d2b33');
      ctx.fillStyle = fin;
      ctx.beginPath();
      ctx.moveTo(p.x - 16, p.y + 2);
      ctx.quadraticCurveTo(p.x - 4, p.y - 28, p.x + 14, p.y + 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(200,230,220,0.6)';
      ctx.lineWidth = 1;
      ctx.stroke();
      placeLabel(ctx, p.x, p.y - 40, `GORM · DEPTH ${gorm.depth}M`);
    }
    return;
  }
  // Surfaced: a huge scaled back, neck and jawed head, lit from the sun side.
  const s = Math.max(0.8, p.scale * 1.6);
  ctx.save();
  ctx.translate(p.x, p.y);
  const body = ctx.createLinearGradient(-90 * s, 0, 90 * s, 0);
  body.addColorStop(0, '#1d4a4a');
  body.addColorStop(0.5, '#2f7a6e');
  body.addColorStop(1, '#123536');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, 6 * s, 95 * s, 26 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(220,240,225,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(0, 2 * s, 95 * s, 26 * s, 0, Math.PI * 1.1, Math.PI * 1.9);
  ctx.stroke();
  // Dorsal spines.
  ctx.fillStyle = '#0f2e2e';
  for (let i = -3; i <= 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo(i * 24 * s - 8 * s, -14 * s);
    ctx.lineTo(i * 24 * s, -34 * s);
    ctx.lineTo(i * 24 * s + 8 * s, -14 * s);
    ctx.closePath();
    ctx.fill();
  }
  // Neck and head, fists raised for the slam.
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(52 * s, -34 * s, 26 * s, 40 * s, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(78 * s, -72 * s, 30 * s, 18 * s, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8f4e0';
  ctx.beginPath();
  ctx.moveTo(96 * s, -78 * s);
  ctx.lineTo(112 * s, -72 * s);
  ctx.lineTo(96 * s, -66 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd24a';
  ctx.beginPath();
  ctx.arc(72 * s, -76 * s, 3.5 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  placeLabel(ctx, p.x, p.y - 96 * s - 8, 'GORM THE TIDEBREAKER');
  if (gorm.slamIn > 0) placeLabel(ctx, p.x, p.y - 96 * s + 8, `SLAM IN ${Math.ceil(gorm.slamIn)}`, { bg: 'rgba(120,20,10,0.9)', color: '#ffd24a' });
}

function drawSeaFill(ctx, world) {
  const fill = world.seaFill;
  if (!fill) return;
  for (const item of fill.flotsam || []) {
    const p = worldToScreen(world, item.x, item.y);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(item.rot || 0);
    const s = (item.s || 1) * p.scale * 1.4;
    if (item.kind === 'planks') {
      ctx.fillStyle = '#7a5a34';
      ctx.fillRect(-16 * s, -3 * s, 32 * s, 6 * s);
      ctx.fillStyle = '#9a7444';
      ctx.fillRect(-14 * s, -6 * s, 28 * s, 4 * s);
      ctx.strokeStyle = '#4a3418';
      ctx.strokeRect(-16 * s, -3 * s, 32 * s, 6 * s);
    } else if (item.kind === 'barrels' || item.kind === 'barrel') {
      const n = item.kind === 'barrels' ? 2 : 1;
      for (let i = 0; i < n; i += 1) {
        const ox = i * 14 * s - (n - 1) * 7 * s;
        const g = ctx.createLinearGradient(ox - 7 * s, 0, ox + 7 * s, 0);
        g.addColorStop(0, '#6e4a22');
        g.addColorStop(0.5, '#a67c44');
        g.addColorStop(1, '#5a3a1a');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(ox, 0, 7 * s, 9 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#2c1c08';
        ctx.stroke();
      }
    } else if (item.kind === 'chest') {
      const g = ctx.createLinearGradient(0, -8 * s, 0, 8 * s);
      g.addColorStop(0, '#8a6428');
      g.addColorStop(1, '#4a3010');
      ctx.fillStyle = g;
      ctx.fillRect(-14 * s, -6 * s, 28 * s, 14 * s);
      ctx.strokeStyle = '#f7c948';
      ctx.lineWidth = 2;
      ctx.strokeRect(-14 * s, -6 * s, 28 * s, 14 * s);
      ctx.fillStyle = '#ffd24a';
      ctx.beginPath();
      ctx.arc(10 * s, -2 * s, 3 * s, 0, Math.PI * 2);
      ctx.arc(16 * s, 2 * s, 2.5 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  for (const item of fill.sky || []) {
    if (item.kind === 'gull') {
      ctx.strokeStyle = 'rgba(30,30,40,0.85)';
      ctx.lineWidth = 1.5;
      const flap = item.flap === 0 ? 0 : 5 * item.flap;
      ctx.beginPath();
      ctx.moveTo(item.sx - 8 * item.s, item.sy);
      ctx.quadraticCurveTo(item.sx - 3 * item.s, item.sy - 4 - flap, item.sx, item.sy);
      ctx.quadraticCurveTo(item.sx + 3 * item.s, item.sy - 4 - flap, item.sx + 8 * item.s, item.sy);
      ctx.stroke();
    } else if (item.kind === 'distant-sail') {
      ctx.fillStyle = '#f4ead0';
      ctx.beginPath();
      ctx.moveTo(item.sx - 8, item.sy);
      ctx.lineTo(item.sx, item.sy - 14);
      ctx.lineTo(item.sx + 8, item.sy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(40,30,20,0.7)';
      ctx.stroke();
    }
  }
}

// ---- Ships, cannon fire and smoke ---------------------------------------
function shipDrawSize(ship, p) {
  const s = p.scale * 1.2;
  return { s, w: 336 * s, gx: p.x - 90 * s, gy: p.y + 6 * s };
}

function drawShip(ctx, world, ship, isPlayer) {
  if (ship.sunk) return;
  const p = worldToScreen(world, ship.x, ship.y);
  const { s, w, gx, gy } = shipDrawSize(ship, p);
  const h = w * (1280 / 1920);
  // Warm light pool and soft reflection on the water beneath her.
  const shadow = ctx.createRadialGradient(gx, gy + h * 0.14, 2, gx, gy + h * 0.14, w * 0.42);
  shadow.addColorStop(0, 'rgba(4,20,26,0.55)');
  shadow.addColorStop(1, 'rgba(4,20,26,0)');
  ctx.fillStyle = shadow;
  ctx.beginPath();
  ctx.ellipse(gx, gy + h * 0.14, w * 0.42, h * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,210,130,0.10)';
  ctx.beginPath();
  ctx.ellipse(gx, gy + h * 0.2, w * 0.36, h * 0.06, 0, 0, Math.PI * 2);
  ctx.fill();
  // Bow wake: white foam curling off the stem.
  ctx.strokeStyle = 'rgba(240,250,248,0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(gx - w * 0.52, gy + h * 0.12);
  ctx.quadraticCurveTo(gx - w * 0.62, gy + h * 0.18, gx - w * 0.56, gy + h * 0.24);
  ctx.stroke();
  const key = ship.boarded ? `${ship.key}-crippled` : ship.key;
  const drawn = drawShipSprite(ctx, {
    key: ship.crippled && ship.key === 'eel' ? 'red-eel-crippled' : key,
    gx, gy, w, heel: ship.list || 0,
  });
  if (!drawn) {
    // Fallback hull while the art loads: a shaded wooden hull with masts.
    ctx.save();
    ctx.translate(gx, gy);
    if (ship.list) ctx.rotate(ship.list);
    ctx.fillStyle = '#6e4a22';
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.45, h * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Name plate above the enemy, hull pips under her. A boarded prize
  // carries no plate up top (the prize overlay already names her) and her
  // crew tag rides below the hull, so nothing crowds the title band.
  if (!isPlayer) {
    if (!ship.boarded) placeLabel(ctx, p.x, gy - h * 0.86 - 8, `${ship.name} — ${ship.captain}`);
    const frac = Math.max(0, ship.hull / ship.hullMax);
    bar(ctx, p.x - 46, gy - h * 0.86 + 6, 92, 6, frac, frac > 0.5 ? '#7fb069' : '#c0392b');
    if (ship.crippled && !ship.boarded) placeLabel(ctx, p.x, gy - h * 0.86 - 26, 'CRIPPLED — BOARD HER [B]', { bg: 'rgba(120,20,10,0.9)', color: '#ffd24a' });
    if (ship.boarded) placeLabel(ctx, p.x, gy + h * 0.22, 'PRIZE CREW ABOARD', { bg: 'rgba(20,90,40,0.9)', color: '#e8f4d0' });
  } else {
    // No plate on the Kestrel herself: the banner tag already names the
    // moment, and a plate here would collide with it.
  }
}

function drawCannonFire(ctx, world) {
  const player = world.player;
  // Aim arc from the Kestrel to the mouse aim, with a range tag — hidden once
  // a prize is taken, when the fight is over.
  const boarded = world.enemies.some((e) => e.boarded);
  if (!player.sunk && world.screen !== 'chart' && !boarded) {
    const from = { x: player.x, y: player.y };
    const points = arcPoints(from.x, from.y, world.aimWorld.x, world.aimWorld.y, 24)
      .map((pt) => worldToScreen(world, pt.x, pt.y));
    const rangeYd = Math.round(Math.hypot(world.aimWorld.x - player.x, world.aimWorld.y - player.y) * 0.8);
    drawCannonArc(ctx, points, `RANGE ${rangeYd} YD`);
  }
  // Flying balls with a bright leading edge.
  for (const ball of world.cannons.balls) {
    const t = Math.min(1, ball.t);
    const dist = Math.hypot(ball.tx - ball.x, ball.ty - ball.y);
    const lift = Math.min(180, dist * 0.28);
    const bx = ball.x + (ball.tx - ball.x) * t;
    const by = ball.y + (ball.ty - ball.y) * t - Math.sin(t * Math.PI) * lift;
    const p = worldToScreen(world, bx, by);
    ctx.fillStyle = '#1a1208';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,220,140,0.9)';
    ctx.beginPath();
    ctx.arc(p.x - 1.5, p.y - 1.5, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Splashes: expanding white rings where shot missed.
  for (const splash of world.cannons.splashes) {
    const p = worldToScreen(world, splash.x, splash.y);
    const r = 6 + splash.age * 34;
    const a = Math.max(0, 0.8 - splash.age);
    ctx.strokeStyle = `rgba(240,250,248,${a.toFixed(2)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * 0.4, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Floating hit numbers.
  for (const hit of world.cannons.hits) {
    const p = worldToScreen(world, hit.x, hit.y);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - hit.age / 1.4);
    ctx.font = 'bold 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#3a2408';
    ctx.strokeText(hit.text, p.x, p.y - hit.age * 22);
    ctx.fillStyle = '#ffd24a';
    ctx.fillText(hit.text, p.x, p.y - hit.age * 22);
    ctx.restore();
  }
  if (world.smoke) drawSmoke(world.smoke, ctx);
}

// ---- HUD -----------------------------------------------------------------
function drawTopBar(ctx, world) {
  const crew = world.crew;
  const g = ctx.createLinearGradient(0, 0, 0, 30);
  g.addColorStop(0, '#16294a');
  g.addColorStop(1, '#0a1730');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, 30);
  ctx.fillStyle = '#f4e3b2';
  ctx.font = `bold 12px ${SERIF}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`VOYAGE DAY ${dayOf(world)} · ${bellsOf(world)} BELLS`, 14, 15);
  ctx.textAlign = 'center';
  ctx.fillText('RANK 19 OF 75', 640, 15);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd24a';
  ctx.fillText(`GOLD ${crew.gold}`, 1266, 15);
  // Storm clock tag under the bar, right side.
  const clock = world.sea.stormActive ? 'STORM HERE' : `STORM ${formatClock(world.sea.stormIn)}`;
  placeLabel(ctx, 1050, 44, clock, { bg: 'rgba(90,20,10,0.85)', color: '#ffd24a' });
}

function drawMinimap(ctx, world) {
  parchmentPanel(ctx, 16, 36, 118, 88);
  ctx.save();
  ctx.beginPath();
  ctx.rect(16, 36, 118, 88);
  ctx.clip();
  ctx.strokeStyle = 'rgba(60,40,16,0.35)';
  ctx.lineWidth = 1;
  for (let x = 16; x <= 134; x += 18) {
    ctx.beginPath();
    ctx.moveTo(x, 36);
    ctx.lineTo(x, 124);
    ctx.stroke();
  }
  for (let y = 36; y <= 124; y += 18) {
    ctx.beginPath();
    ctx.moveTo(16, y);
    ctx.lineTo(134, y);
    ctx.stroke();
  }
  const dot = (wx, wy, color, r = 3) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(16 + (wx / 2600) * 118, 36 + (wy / 1000) * 88, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const isle of ISLANDS) dot(isle.x, isle.y, isle.kind === 'treasure' ? '#c0392b' : '#2c5a2c', isle.kind === 'treasure' ? 4 : 3);
  for (const enemy of world.enemies) {
    if (!enemy.sunk) dot(enemy.x, enemy.y, '#a02020', 3);
  }
  dot(world.player.x, world.player.y, '#1a4a8a', 4);
  // Inked squares: the chart fills in as the voyage inks it (fixed order).
  const inked = Math.min(64, 10 + world.kills * 4 + Math.floor(world.crew.gold / 100));
  const inkOrder = [0, 7, 14, 3, 10, 17, 5, 12, 19, 2, 9, 16, 23, 6, 13, 20, 1, 8, 15, 22, 4, 11, 18, 25, 29, 26, 27, 28, 24, 21];
  ctx.fillStyle = 'rgba(40,90,160,0.4)';
  for (let i = 0; i < Math.min(inked, inkOrder.length); i += 1) {
    const cell = inkOrder[i];
    ctx.fillRect(17 + (cell % 6) * 18, 37 + Math.floor(cell / 6) * 18, 16, 16);
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(12,22,44,0.85)';
  ctx.beginPath();
  ctx.roundRect(14, 128, 88, 25, 3);
  ctx.fill();
  ink(ctx, 'THE SALT SEA', 18, 137, `italic bold 10px ${SERIF}`, '#f4e3b2');
  ink(ctx, `${inked}/64 INKED`, 18, 149, `bold 9px ${SERIF}`, '#ffd24a');
}

function drawCompass(ctx, world) {
  const cx = 1210;
  const cy = 78;
  const g = ctx.createRadialGradient(cx - 10, cy - 12, 4, cx, cy, 40);
  g.addColorStop(0, '#fdf6d8');
  g.addColorStop(0.6, '#e8d9a8');
  g.addColorStop(1, '#c9b078');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2c2416';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Rose ticks around the dial.
  ctx.strokeStyle = '#2c2416';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 8; i += 1) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.sin(a) * 31, cy - Math.cos(a) * 31);
    ctx.lineTo(cx + Math.sin(a) * 36, cy - Math.cos(a) * 36);
    ctx.stroke();
  }
  // Wind rose: the needle points where the wind blows toward.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(world.sea.windAngle + Math.PI / 2);
  ctx.fillStyle = '#a02020';
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.lineTo(6, 4);
  ctx.lineTo(-6, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#2c2416';
  ctx.font = `bold 11px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.fillText('N', cx, cy - 26);
  ctx.fillText('E', cx + 28, cy + 4);
  ctx.fillText('S', cx, cy + 32);
  ctx.fillText('W', cx - 28, cy + 4);
  // Wind block on its own dark tag, clear of the dial and the isle labels.
  ctx.fillStyle = 'rgba(12,22,44,0.72)';
  ctx.beginPath();
  ctx.roundRect(1116, 222, 152, 42, 3);
  ctx.fill();
  ink(ctx, `WIND ${windName(world.sea.windAngle)} ${Math.round(world.sea.windKnots)} KN`, 1262, 234, `bold 10px ${SERIF}`, '#f4e3b2', 'right');
  const eff = sailEfficiency(world.player.heading, world.sea.windAngle);
  const point = eff > 0.9 ? 'BEAM REACH' : eff > 0.7 ? 'BROAD REACH' : eff > 0.5 ? 'CLOSE-HAULED' : 'IN IRONS';
  ink(ctx, `${point} ${world.knots.toFixed(1)} KN`, 1262, 248, `bold 10px ${SERIF}`, '#f4e3b2', 'right');
  ink(ctx, `GLASS ${world.player.powder} POWDER READY`, 1262, 262, `bold 10px ${SERIF}`, '#ffd24a', 'right');
}

function drawCrewCargoPanels(ctx, world, zones) {
  const crew = world.crew;
  // CREW panel.
  navyPanel(ctx, 16, 322, 168, 146);
  ink(ctx, 'CREW', 26, 340, `italic bold 13px ${SERIF}`, '#f4e3b2');
  ink(ctx, `${crew.gunners + crew.sailors + crew.carpenters} OF 14 HANDS`, 174, 340, `bold 9px ${SERIF}`, '#ffd24a', 'right');
  const stations = [
    ['1 SAILS', 'sailors', crew.sailors, 'TRIM 97 PERCENT'],
    ['2 GUNS', 'gunners', crew.gunners, 'RELOAD 1.9 S'],
    ['3 REPAIR', 'carpenters', crew.carpenters, 'PUMPS 3 TONS A MIN'],
  ];
  let y = 358;
  for (const [label, key, count, note] of stations) {
    ink(ctx, label, 26, y, `bold 11px ${SERIF}`, '#f4e3b2');
    ink(ctx, String(count), 92, y, `bold 11px ${SERIF}`, '#ffd24a');
    // - / + station zones the game clicks to move hands.
    ctx.fillStyle = '#3a2a10';
    ctx.beginPath();
    ctx.roundRect(108, y - 10, 14, 12, 2);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(126, y - 10, 14, 12, 2);
    ctx.fill();
    ctx.fillStyle = '#ffd24a';
    ctx.font = `bold 10px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.fillText('−', 115, y);
    ctx.fillText('+', 133, y);
    zones.push({ x: 108, y: y - 10, w: 14, h: 12, kind: 'station', key, delta: -1 });
    zones.push({ x: 126, y: y - 10, w: 14, h: 12, kind: 'station', key, delta: 1 });
    ink(ctx, note, 26, y + 12, `9px ${SERIF}`, '#c9b98a');
    // Dotted count bar, right-aligned on the note line.
    ctx.fillStyle = '#ffd24a';
    for (let d = 0; d < count; d += 1) {
      ctx.beginPath();
      ctx.arc(174 - d * 5, y + 9, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    y += 30;
  }
  ink(ctx, `VICTUALS 7 DAYS, EAGER`, 26, y + 8, `bold 10px ${SERIF}`, '#f4e3b2');
  // CARGO panel.
  navyPanel(ctx, 192, 322, 210, 146);
  ink(ctx, 'CARGO', 202, 340, `italic bold 13px ${SERIF}`, '#f4e3b2');
  const weight = crew.cargo.reduce((sum, item) => sum + item.units, 0);
  ink(ctx, `${weight} OF 32 TONS`, 392, 340, `bold 9px ${SERIF}`, '#ffd24a', 'right');
  let cy = 358;
  for (const item of crew.cargo) {
    ink(ctx, item.label.toUpperCase(), 202, cy, `bold 10px ${SERIF}`, '#f4e3b2');
    ink(ctx, `${item.units} T · ${item.price} G`, 344, cy, `bold 10px ${SERIF}`, '#ffd24a', 'right');
    ctx.fillStyle = '#3a2a10';
    ctx.beginPath();
    ctx.roundRect(350, cy - 10, 20, 12, 2);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(374, cy - 10, 20, 12, 2);
    ctx.fill();
    ctx.fillStyle = '#ffd24a';
    ctx.font = `bold 9px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.fillText('BUY', 360, cy);
    ctx.fillText('SELL', 384, cy);
    zones.push({ x: 350, y: cy - 10, w: 20, h: 12, kind: 'buy', key: item.key, delta: 0 });
    zones.push({ x: 374, y: cy - 10, w: 20, h: 12, kind: 'sell', key: item.key, delta: 0 });
    cy += 20;
  }
  ink(ctx, 'COSTS 2.6 KN', 202, cy + 6, `bold 10px ${SERIF}`, '#f4e3b2');
  ink(ctx, 'VICTUALS 7 DAYS, EAGER', 202, cy + 20, `bold 10px ${SERIF}`, '#f4e3b2');
  // GUNS panel, bottom right, with hull / sails / crew bars.
  navyPanel(ctx, 924, 322, 340, 146);
  ink(ctx, 'GUNS', 934, 340, `italic bold 13px ${SERIF}`, '#f4e3b2');
  ink(ctx, 'CHAIN SHOT', 1254, 340, `bold 11px ${SERIF}`, '#ffd24a', 'right');
  const reloading = world.player.reload > 0;
  ink(ctx, reloading ? `PORT GUNS · RELOADING ${world.player.reload.toFixed(1)} S` : 'PORT GUNS · 6 READY', 934, 358, `bold 11px ${SERIF}`, reloading ? '#e8a34a' : '#7fb069');
  ink(ctx, reloading ? 'STARBOARD GUNS · LOADING' : 'STARBOARD GUNS · 6 READY', 934, 374, `bold 11px ${SERIF}`, reloading ? '#e8a34a' : '#7fb069');
  const hullFrac = Math.max(0, world.player.hull / world.player.hullMax);
  const crewFrac = Math.max(0, world.player.crew / world.player.crewMax);
  const sailFrac = 0.97;
  bar(ctx, 934, 392, 200, 9, hullFrac, '#7fb069', 'HULL', Math.round(world.player.hull));
  bar(ctx, 934, 412, 200, 9, sailFrac, '#7fb069', 'SAILS', 97);
  bar(ctx, 934, 432, 200, 9, crewFrac, '#7fb069', 'CREW', world.player.crew);
  ink(ctx, `BATTLE SAIL · POWDER ${world.player.powder} · 6 GUNS · RELOAD 1.9 S`, 934, 458, `bold 10px ${SERIF}`, '#ffd24a');
}

function drawMissionLine(ctx, world, title, sub) {
  goldTitle(ctx, title, 640, 52, 38);
  if (sub) {
    ctx.save();
    ctx.font = `italic bold 12px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff3c4';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#3a2408';
    ctx.strokeText(sub, 640, 84);
    ctx.fillText(sub, 640, 84);
    ctx.restore();
  }
  const mission = 'COMMISSION: LETTER 3 OF 6 — SINK THE RED EEL · 4 DAYS LEFT';
  ctx.save();
  ctx.font = `bold 11px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f4e3b2';
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#3a2408';
  ctx.strokeText(mission, 640, 108);
  ctx.fillText(mission, 640, 108);
  ctx.restore();
  if (world.banner && world.bannerAge < 8) {
    placeLabel(ctx, 640, 134, world.banner, { bg: 'rgba(12,22,44,0.88)' });
  }
  // Bottom bar: our ship, refits and officers — every voyage in one line.
  ink(ctx, 'SLOOP · KESTREL — 2 OF 12 REFITS · OFFICERS: J. REEF · P. VOSS · T. OAK · E. MARSH', 640, 476, `bold 11px ${SERIF}`, '#f4e3b2', 'center');
}

// ---- Prize overlay (boarding + won) --------------------------------------
function drawPrize(ctx, world, title, sub) {
  const crew = world.crew;
  goldTitle(ctx, title, 640, 60, 44);
  if (sub) {
    ctx.save();
    ctx.font = `italic bold 13px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff3c4';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#3a2408';
    ctx.strokeText(sub, 640, 88);
    ctx.fillText(sub, 640, 88);
    ctx.restore();
  }
  // The plunder table, left.
  drawTradePanel(ctx, 16, 108, 216, 168, 'THE PLUNDER');
  let y = 148;
  let worth = 0;
  for (const item of crew.cargo) {
    const value = item.units * item.price;
    worth += value;
    ink(ctx, item.label.toUpperCase(), 26, y, `bold 11px ${SERIF}`);
    ink(ctx, `${item.units} T`, 150, y, `bold 11px ${SERIF}`);
    ink(ctx, String(value), 222, y, `bold 11px ${SERIF}`, '#a02020', 'right');
    y += 20;
  }
  ink(ctx, `WORTH ${worth} GOLD`, 26, y + 6, `bold 12px ${SERIF}`, '#a02020');
  drawTradePanel(ctx, 16, 292, 216, 92, 'COMMISSION DONE  +140');
  ink(ctx, 'THE RED EEL', 26, 330, `bold 11px ${SERIF}`);
  ink(ctx, 'ADMIRALTY  NEUTRAL', 26, 348, `bold 10px ${SERIF}`);
  ink(ctx, 'LEDGER COMPANY  WARY', 26, 364, `bold 10px ${SERIF}`);
  ink(ctx, 'FREE PORTS  FRIENDLY', 26, 380, `bold 10px ${SERIF}`);
  // Notoriety ladder, right.
  drawTradePanel(ctx, 1032, 108, 216, 200, 'NOTORIETY');
  ink(ctx, 'RANK 19 OF 75', 1238, 125, `bold 10px ${SERIF}`, '#a02020', 'right');
  const ladder = [
    ['TERROR OF THE SALT SEA', 800],
    ['DREAD OF THE ROADS', 500],
    ['INK CAPTAIN', 300],
    ['SEA WOLF', 180],
    ['CORSAIR', 90],
    ['RAIDER', 40],
    ['DECKHAND', 0],
  ];
  let ly = 150;
  for (const [name, pts] of ladder) {
    const ours = name === rankFor(crew.gold);
    if (ours) {
      ctx.fillStyle = 'rgba(247,201,72,0.5)';
      ctx.fillRect(1036, ly - 12, 208, 16);
    }
    ink(ctx, name, 1042, ly, `bold 10px ${SERIF}`, ours ? '#7a1a08' : '#2c2416');
    ink(ctx, String(pts), 1234, ly, `bold 10px ${SERIF}`, '#2c2416', 'right');
    ly += 19;
  }
  // Stat boxes, centre bottom.
  const stats = [
    [`${world.kills}`, 'PRIZES TAKEN'],
    [`${crew.gold}`, 'GOLD IN CHEST'],
    [`${Math.round(world.player.hull)}`, 'HULL LEFT'],
  ];
  let sx = 470;
  for (const [num, label] of stats) {
    parchmentPanel(ctx, sx, 330, 106, 62);
    ink(ctx, num, sx + 53, 362, `bold 24px ${SERIF}`, '#a02020', 'center');
    ink(ctx, label, sx + 53, 382, `bold 9px ${SERIF}`, '#2c2416', 'center');
    sx += 116;
  }
  ink(ctx, `VOYAGE: DAY ${dayOf(world)}, ${world.kills} PRIZES, ${10 + world.kills * 4 + Math.floor(crew.gold / 100)} SQUARES INKED`, 640, 414, `bold 11px ${SERIF}`, '#f4e3b2', 'center');
  // Buttons.
  const buttons = ['PLUNDER [ENTER]', 'TAKE HER [T]', 'SINK HER [K]'];
  let bx = 470;
  for (const b of buttons) {
    const g = ctx.createLinearGradient(bx, 428, bx, 458);
    g.addColorStop(0, '#ffe98a');
    g.addColorStop(1, '#d99a1f');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(bx, 428, 106, 30, 4);
    ctx.fill();
    ctx.strokeStyle = '#3a2408';
    ctx.lineWidth = 2;
    ctx.stroke();
    ink(ctx, b, bx + 53, 448, `bold 11px ${SERIF}`, '#3a2408', 'center');
    bx += 116;
  }
}

// ---- Port screen ----------------------------------------------------------
function drawPort(ctx, world) {
  const crew = world.crew;
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, '#0e2242');
  g.addColorStop(1, '#071426');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  goldTitle(ctx, 'PORT: SALTQUAY', 200, 34, 30, 'left');
  ink(ctx, 'The Red Eel sails two days south. Fit the Kestrel for the chase.', 16, 56, `italic 12px ${SERIF}`, '#f4e3b2');
  ink(ctx, `${crew.gold} GOLD`, 1264, 34, `bold 20px ${SERIF}`, '#ffd24a', 'right');
  // REFITS, left.
  drawTradePanel(ctx, 16, 66, 300, 330, 'REFITS');
  const tabs = ['HULL', 'RIG', 'GUNS', 'QUARTERS'];
  let tx = 26;
  for (const tab of tabs) {
    const active = tab === 'GUNS';
    ctx.fillStyle = active ? '#f7c948' : '#d8c49a';
    ctx.beginPath();
    ctx.roundRect(tx, 92, 66, 20, 3);
    ctx.fill();
    ctx.strokeStyle = '#3a2408';
    ctx.lineWidth = 1;
    ctx.stroke();
    ink(ctx, tab, tx + 33, 106, `bold 10px ${SERIF}`, '#3a2408', 'center');
    tx += 70;
  }
  const refits = [
    ['LONG NINES', '450 GOLD', '+18 PERCENT REACH', 'RELOAD 12 PERCENT SLOWER', 'REMOVE'],
    ['COPPER BOTTOM', '320 GOLD', '+10 PERCENT SPEED', 'KEEPS THE WORMS OUT', 'FIT'],
    ['FLINTLOCKS', '280 GOLD', '+20 PERCENT HIT CHANCE', 'FLINTS COME DEAR', 'REMOVE'],
    ['GUN TACKLES', '190 GOLD', 'RELOAD 15 PERCENT SOONER', 'ROPE AND BLOCKS', 'FIT'],
  ];
  let ry = 128;
  for (const [name, price, good, bad, action] of refits) {
    ink(ctx, name, 26, ry, `bold 12px ${SERIF}`);
    ink(ctx, price, 306, ry, `bold 11px ${SERIF}`, '#a02020', 'right');
    ink(ctx, good, 26, ry + 14, `bold 10px ${SERIF}`, '#2c6e2c');
    ink(ctx, bad, 26, ry + 27, `bold 10px ${SERIF}`, '#a02020');
    ctx.fillStyle = '#f7c948';
    ctx.beginPath();
    ctx.roundRect(246, ry + 16, 60, 18, 3);
    ctx.fill();
    ctx.strokeStyle = '#3a2408';
    ctx.stroke();
    ink(ctx, action, 276, ry + 29, `bold 10px ${SERIF}`, '#3a2408', 'center');
    ry += 62;
  }
  ink(ctx, '2 OF 12 REFITS FITTED', 26, 384, `bold 10px ${SERIF}`, '#a02020');
  // YOUR SLOOP, centre.
  drawTradePanel(ctx, 332, 66, 420, 340, 'YOUR SLOOP · KESTREL');
  drawShipSprite(ctx, { key: 'kestrel', gx: 542, gy: 208, w: 250 });
  ink(ctx, 'SLOOP · KESTREL · 2 OF 12 REFITS', 342, 256, `bold 11px ${SERIF}`);
  ink(ctx, 'CARGO 20 OF 32 T', 342, 274, `bold 11px ${SERIF}`);
  ink(ctx, 'COSTS 2.6 KN', 742, 274, `bold 11px ${SERIF}`, '#a02020', 'right');
  bar(ctx, 342, 288, 200, 9, 0.83, '#7fb069', 'SAILS 10', 97, '#2c2416');
  bar(ctx, 342, 308, 200, 9, 0.43, '#7fb069', 'GUNS 6', 6, '#2c2416');
  bar(ctx, 342, 328, 200, 9, 0.86, '#7fb069', 'REPAIR 2', 2, '#2c2416');
  ink(ctx, 'TRIM 97 PERCENT · RELOAD 1.9 S', 742, 294, `bold 10px ${SERIF}`, '#2c2416', 'right');
  ink(ctx, 'VICTUALS 7 DAYS, EAGER', 342, 350, `bold 11px ${SERIF}`);
  const officers = [
    ['BOSUN', 'J. REEF'],
    ['GUNNER', 'P. VOSS'],
    ['CARPENTER', 'T. OAK'],
    ['NAVIGATOR', 'E. MARSH'],
  ];
  let ox = 352;
  for (const [role, name] of officers) {
    ink(ctx, role, ox + 20, 376, `bold 9px ${SERIF}`, '#2c2416', 'center');
    ink(ctx, name, ox + 20, 392, `bold 11px ${SERIF}`, '#7a1a08', 'center');
    ox += 100;
  }
  // SHIPYARD, right.
  drawTradePanel(ctx, 768, 66, 496, 200, 'SHIPYARD');
  ink(ctx, '6 CLASSES', 1254, 83, `bold 10px ${SERIF}`, '#a02020', 'right');
  const classes = [
    ['CUTTER', 'SWAP', '12 KN · 2 GUNS · 14 T'],
    ['SLOOP', 'YOURS', '13 KN · 6 GUNS · 32 T'],
    ['LUGGER', 'BUY 480', '14 KN · 4 GUNS · 24 T'],
    ['BRIG', 'BUY 900', '12 KN · 8 GUNS · 40 T'],
    ['XEBEC', 'BUY 760', '15 KN · 6 GUNS · 30 T'],
    ['FLUYT', 'BUY 640', '11 KN · 4 GUNS · 46 T'],
  ];
  let cx = 778;
  let cy = 96;
  classes.forEach(([name, action, stats], i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = 778 + col * 164;
    const y = 98 + row * 78;
    drawShipSprite(ctx, { key: 'kestrel', gx: x + 60, gy: y + 36, w: 72 });
    ink(ctx, name, x + 60, y + 54, `bold 10px ${SERIF}`, '#2c2416', 'center');
    ink(ctx, action, x + 60, y + 66, `bold 10px ${SERIF}`, action === 'YOURS' ? '#2c6e2c' : '#a02020', 'center');
    ink(ctx, stats, x + 60, y + 76, `8px ${SERIF}`, '#2c2416', 'center');
    void cx;
    void cy;
  });
  // REFITS grid, bottom right.
  drawTradePanel(ctx, 768, 276, 496, 120, 'REFITS');
  ink(ctx, '2 OF 12 REFITS', 1254, 293, `bold 10px ${SERIF}`, '#a02020', 'right');
  const grid = [
    ['HULL', 'CB', 'OD', 'IK'],
    ['RIG', 'SS', 'TT', 'PB'],
    ['GUNS', 'LN', 'CA', 'FG'],
    ['QUARTERS', 'HD', 'CG', 'SB'],
  ];
  let gy = 312;
  for (const [rowName, ...codes] of grid) {
    ink(ctx, rowName, 778, gy, `bold 10px ${SERIF}`);
    let gx2 = 860;
    for (const code of codes) {
      ctx.fillStyle = code === 'LN' || code === 'FG' ? '#f7c948' : '#d8c49a';
      ctx.beginPath();
      ctx.roundRect(gx2, gy - 12, 34, 16, 2);
      ctx.fill();
      ctx.strokeStyle = '#3a2408';
      ctx.stroke();
      ink(ctx, code, gx2 + 17, gy, `bold 9px ${SERIF}`, '#3a2408', 'center');
      gx2 += 96;
    }
    gy += 20;
  }
  // Bottom button bar.
  const buttons = ['MARKET', 'CREW', 'SHIPYARD', 'REFITS', 'CHARTS', 'TAVERN', 'SET SAIL [ENTER]'];
  let bx = 16;
  for (const b of buttons) {
    const w = b === 'SET SAIL [ENTER]' ? 190 : 130;
    const g2 = ctx.createLinearGradient(bx, 416, bx, 452);
    g2.addColorStop(0, '#ffe98a');
    g2.addColorStop(1, '#d99a1f');
    ctx.fillStyle = g2;
    ctx.beginPath();
    ctx.roundRect(bx, 416, w, 36, 4);
    ctx.fill();
    ctx.strokeStyle = '#3a2408';
    ctx.lineWidth = 2;
    ctx.stroke();
    ink(ctx, b, bx + w / 2, 439, `bold 13px ${SERIF}`, '#3a2408', 'center');
    bx += w + 12;
  }
}

// ---- Chart screen ---------------------------------------------------------
const CHART_PORTS = [
  ['SALTQUAY', 180, 700], ['WRECK OF THE MERIDIAN', 900, 430],
  ['SHATTER REEF', 1450, 820], ['TREASURE ISLE', 2380, 500],
];
const CHART_SEAS = [
  ['THE SALT SEA', 'SELLS SEA SALT, DARK RUM · BUYS POWDER KEGS', 'HOME WATERS'],
  ['THE MERIDIAN DEEP', 'SELLS SUNKEN RELICS · BUYS DARK RUM', 'GORM\u2019S WAKE'],
  ['THE SHALLOW ROADS', 'SELLS POWDER KEGS · BUYS SEA SALT', 'REEFS AND SHOALS'],
  ['THE FREE PORTS', 'SELLS DARK RUM, SEA SALT · BUYS SUNKEN RELICS', 'OPEN TRADE'],
];

function drawChart(ctx, world) {
  const g = ctx.createLinearGradient(0, 0, VIEW_W, VIEW_H);
  g.addColorStop(0, '#e9dcb0');
  g.addColorStop(0.5, '#dfc992');
  g.addColorStop(1, '#e6d5a8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.strokeStyle = 'rgba(90,60,20,0.16)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 720; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, VIEW_H);
    ctx.stroke();
  }
  for (let y = 0; y <= VIEW_H; y += 48) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(720, y);
    ctx.stroke();
  }
  const mx = (wx) => 30 + (wx / 2600) * 660;
  const my = (wy) => 60 + (wy / 1000) * 380;
  // Sea names across the chart.
  ink(ctx, 'THE SALT SEA', 120, 130, `italic bold 13px ${SERIF}`, '#5a4a28');
  ink(ctx, 'THE MERIDIAN DEEP', 280, 340, `italic bold 13px ${SERIF}`, '#5a4a28');
  ink(ctx, 'THE SHALLOW ROADS', 470, 110, `italic bold 13px ${SERIF}`, '#5a4a28');
  ink(ctx, 'THE FREE PORTS', 180, 400, `italic bold 13px ${SERIF}`, '#5a4a28');
  // Compass roses.
  for (const [rx, ry] of [[660, 110], [90, 430]]) {
    ctx.save();
    ctx.translate(rx, ry);
    ctx.strokeStyle = '#5a4a28';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 8; i += 1) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(3, 0);
      ctx.lineTo(-3, 0);
      ctx.closePath();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // Ports as inked dots with names.
  ctx.font = `bold 8px ${SERIF}`;
  for (const [name, wx, wy] of CHART_PORTS) {
    const x = mx(wx);
    const y = my(wy);
    ctx.fillStyle = '#2c2416';
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(44,36,22,0.5)';
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#2c2416';
    ctx.textAlign = 'left';
    ctx.fillText(name, x + 8, y + 3);
  }
  // Treasure Isle marked with a red X and the dashed course from Saltquay.
  const txp = mx(2380);
  const typ = my(500);
  ctx.strokeStyle = '#a02020';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(txp - 7, typ - 7);
  ctx.lineTo(txp + 7, typ + 7);
  ctx.moveTo(txp + 7, typ - 7);
  ctx.lineTo(txp - 7, typ + 7);
  ctx.stroke();
  ctx.setLineDash([6, 5]);
  ctx.strokeStyle = '#7a1a08';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(mx(180), my(700));
  ctx.quadraticCurveTo(mx(1200), my(300), txp, typ);
  ctx.stroke();
  ctx.setLineDash([]);
  // The Kestrel's inked position.
  const kx = mx(world.player.x);
  const ky = my(world.player.y);
  drawShipSprite(ctx, { key: 'kestrel', gx: kx, gy: ky, w: 54 });
  // Title and legend.
  goldTitle(ctx, 'THE CHART OF THE SALT SEA', 30, 34, 26, 'left');
  ink(ctx, 'ADMIRALTY FOLIO · CHARTED SEA & TRADE WINDS', 30, 58, `italic 12px ${SERIF}`, '#5a4a28');
  drawTradePanel(ctx, 748, 56, 516, 268, 'SEAS & TRADE');
  let ly = 96;
  CHART_SEAS.forEach(([name, trade, hazard]) => {
    ink(ctx, name, 758, ly, `bold 11px ${SERIF}`);
    ink(ctx, hazard, 1254, ly, `bold 10px ${SERIF}`, '#a02020', 'right');
    ink(ctx, trade, 758, ly + 13, `9px ${SERIF}`, '#4a3a1a');
    ly += 34;
  });
  ink(ctx, 'COURSE SET: SALTQUAY TO TREASURE ISLE', 758, 244, `bold 11px ${SERIF}`, '#7a1a08');
  ink(ctx, `4 DAYS LEFT · ${800 - world.crew.gold} GOLD SHORT OF THE PRIZE`, 758, 262, `bold 10px ${SERIF}`, '#2c2416');
  // Stat boxes.
  const inked = Math.min(64, 10 + world.kills * 4 + Math.floor(world.crew.gold / 100));
  const stats = [
    ['6', 'PORTS'], ['4', 'GOODS'], ['6', 'SHIPS'],
    ['1', 'SEA'], ['6', 'COMMISSIONS'], [`${inked}`, 'OF 64 SQUARES INKED'],
  ];
  let sx = 748;
  stats.forEach(([num, label], i) => {
    if (i === 3) { sx = 748; }
    const x = 748 + (i % 3) * 172;
    const y = 336 + Math.floor(i / 3) * 58;
    parchmentPanel(ctx, x, y, 160, 48);
    ink(ctx, num, x + 80, y + 26, `bold 22px ${SERIF}`, '#a02020', 'center');
    ink(ctx, label, x + 80, y + 42, `bold 8px ${SERIF}`, '#2c2416', 'center');
    void sx;
  });
  ink(ctx, `6 PORTS, 4 GOODS, 6 SHIPS, 1 SEA, 6 COMMISSIONS, 12 REFITS, 4 SHOT TYPES, ${inked} OF 64 INKED`, 640, 470, `bold 11px ${SERIF}`, '#1c2a44', 'center');
}

// ---- Renderer -------------------------------------------------------------
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const renderer = {
    canvas,
    zones: [],
    draw(world, screen, best, audioEnabled) {
      renderer.zones = [];
      ctx.clearRect(0, 0, VIEW_W, VIEW_H);
      if (screen === 'chart') {
        drawChart(ctx, world);
        return;
      }
      if (screen === 'port') {
        drawPort(ctx, world);
        return;
      }
      if (screen === 'title') {
        drawSea(ctx, world);
        drawShip(ctx, world, world.player, true);
        for (const enemy of world.enemies) drawShip(ctx, world, enemy, false);
        goldTitle(ctx, 'SALT & THUNDER', 640, 120, 52);
        ink(ctx, 'ADMIRAL MARA VOSS AND THE KESTREL', 640, 156, `italic bold 15px ${SERIF}`, '#fff3c4', 'center');
        ink(ctx, 'PLUNDER 800 GOLD AND REACH TREASURE ISLE BEFORE THE STORM', 640, 200, `bold 13px ${SERIF}`, '#f4e3b2', 'center');
        ink(ctx, 'A/D STEER · W/S TRIM SAILS · MOUSE AIMS THE CANNONS · CLICK FIRES', 640, 224, `bold 12px ${SERIF}`, '#f4e3b2', 'center');
        ink(ctx, 'B BOARD · E SALVAGE · R REPAIR · Q TIDE SURGE · M CHART', 640, 244, `bold 12px ${SERIF}`, '#f4e3b2', 'center');
        goldTitle(ctx, 'PRESS SPACE TO WEIGH ANCHOR', 640, 300, 24);
        if (best > 0) ink(ctx, `BEST HAUL: ${best} GOLD`, 640, 330, `bold 13px ${SERIF}`, '#ffd24a', 'center');
        return;
      }
      if (screen === 'won') {
        drawSea(ctx, world);
        drawShip(ctx, world, world.player, true);
        for (const enemy of world.enemies) drawShip(ctx, world, enemy, false);
        drawPrize(ctx, world, 'PRIZE TAKEN!', world.overReason || 'PLUNDERED! TREASURE ISLE REACHED');
        return;
      }
      if (screen === 'lost') {
        drawSea(ctx, world);
        goldTitle(ctx, 'THE KESTREL GOES DOWN', 640, 120, 40);
        if (world.overReason) ink(ctx, world.overReason, 640, 160, `bold 14px ${SERIF}`, '#f4e3b2', 'center');
        ink(ctx, `THE CHEST HELD ${world.crew.gold} GOLD · PRESS SPACE TO SAIL AGAIN`, 640, 200, `bold 13px ${SERIF}`, '#ffd24a', 'center');
        return;
      }
      // Play and paused share the sea scene.
      drawSea(ctx, world);
      for (const enemy of world.enemies) drawShip(ctx, world, enemy, false);
      drawShip(ctx, world, world.player, true);
      drawCannonFire(ctx, world);
      drawTopBar(ctx, world);
      const boarded = world.enemies.some((e) => e.boarded);
      if (boarded) {
        drawPrize(ctx, world, 'PRIZE TAKEN!', 'THE RED EEL STRUCK HER COLOURS');
      } else {
        drawMinimap(ctx, world);
        drawCompass(ctx, world);
        drawMissionLine(ctx, world, 'BROADSIDE!', 'THE RED EEL OFF TREASURE ISLE — CHAIN SHOT AWAY');
        drawCrewCargoPanels(ctx, world, renderer.zones);
      }
      if (screen === 'paused') {
        ctx.fillStyle = 'rgba(6,14,28,0.55)';
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);
        goldTitle(ctx, 'PAUSED', 640, 200, 44);
        ink(ctx, 'PRESS P TO RESUME THE VOYAGE', 640, 244, `bold 14px ${SERIF}`, '#f4e3b2', 'center');
      }
      void audioEnabled;
    },
  };
  return renderer;
}

export function createGameRenderer(canvas) {
  return createRenderer(canvas);
}
