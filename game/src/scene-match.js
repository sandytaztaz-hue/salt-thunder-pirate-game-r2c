// Shared scene painters: sunset sky, chart sea, islands, cannon arcs, panels.
// Fresh code for the rebuild — every surface gets gradient + highlight + shadow.
export function paintSunsetSky(ctx, w, horizonY, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY + 30);
  sky.addColorStop(0, '#f7c489');
  sky.addColorStop(0.45, '#f9a55c');
  sky.addColorStop(0.8, '#f2d38a');
  sky.addColorStop(1, '#cfe3e8');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizonY + 30);
  // Low sun with a warm halo, drifting slowly with time.
  const sx = w * 0.62 + Math.sin(t * 0.01) * 6;
  const sy = horizonY - 42;
  const halo = ctx.createRadialGradient(sx, sy, 4, sx, sy, 120);
  halo.addColorStop(0, 'rgba(255,236,180,0.95)');
  halo.addColorStop(0.35, 'rgba(255,200,110,0.55)');
  halo.addColorStop(1, 'rgba(255,200,110,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sx - 130, sy - 130, 260, 260);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(sx, sy, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd977';
  ctx.beginPath();
  ctx.arc(sx, sy, 20, 0, Math.PI * 2);
  ctx.fill();
  // Thin sunset clouds, lit underneath.
  ctx.fillStyle = 'rgba(255,214,160,0.75)';
  for (const [cx, cy, cw] of [[120, 46, 150], [760, 30, 190], [1050, 66, 130]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw / 2, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(214,120,80,0.5)';
  for (const [cx, cy, cw] of [[150, 54, 140], [790, 38, 170], [1070, 74, 120]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw / 2, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawSunsetSky(ctx, w, horizonY, t) {
  paintSunsetSky(ctx, w, horizonY, t);
}

export function paintChartSea(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#e8d9ac');
  g.addColorStop(0.5, '#dfc992');
  g.addColorStop(1, '#e6d5a8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // Parchment mottling.
  ctx.fillStyle = 'rgba(120,90,40,0.06)';
  for (let i = 0; i < 40; i += 1) {
    const x = ((i * 317) % w);
    const y = ((i * 211) % h);
    ctx.beginPath();
    ctx.ellipse(x, y, 26 + (i % 5) * 12, 14 + (i % 3) * 8, i, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawChartSea(ctx, w, h) {
  paintChartSea(ctx, w, h);
}

// A shaded island: sand rim, green-gold interior, dark outline, label below.
export function paintIsland(ctx, x, y, r, label, kind) {
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r);
  if (kind === 'treasure') {
    g.addColorStop(0, '#e8c96a');
    g.addColorStop(0.6, '#c9a13f');
    g.addColorStop(1, '#8a6a24');
  } else if (kind === 'port') {
    g.addColorStop(0, '#b8c98a');
    g.addColorStop(0.6, '#7d9a55');
    g.addColorStop(1, '#4c6232');
  } else if (kind === 'wreck') {
    g.addColorStop(0, '#9a8a72');
    g.addColorStop(0.6, '#6e5c44');
    g.addColorStop(1, '#453729');
  } else {
    g.addColorStop(0, '#a8b878');
    g.addColorStop(0.6, '#6e8a4e');
    g.addColorStop(1, '#3f5a2c');
  }
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,40,16,0.85)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,244,200,0.7)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(x, y - 2, r * 0.86, r * 0.5, 0, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();
  if (kind === 'treasure') {
    ctx.fillStyle = '#3a2a10';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('✦', x, y + 5);
  }
  if (label) {
    ctx.font = 'bold 10px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(20,30,50,0.9)';
    ctx.fillText(label, x, y + r * 0.62 + 12);
  }
}

export function drawIsland(ctx, x, y, r, label, kind) {
  paintIsland(ctx, x, y, r, label, kind);
}

// A small outlined label tag on the water or sky, with a leader dot.
export function placeLabel(ctx, x, y, text, opts = {}) {
  ctx.save();
  ctx.font = opts.font || 'bold 10px Georgia, serif';
  const w = ctx.measureText(text).width + 12;
  const h = 15;
  // Keep the whole tag on screen.
  const cx = Math.max(w / 2 + 4, Math.min(1280 - w / 2 - 4, x));
  ctx.fillStyle = opts.bg || 'rgba(12,22,44,0.82)';
  ctx.strokeStyle = opts.border || 'rgba(240,210,130,0.8)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, y - h / 2, w, h, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = opts.color || '#f4e3b2';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, y + 0.5);
  ctx.restore();
}

// The cannon arc: a dashed gold parabola on the water with a range tag.
export function paintCannonArc(ctx, points, label) {
  if (!points || points.length < 2) return;
  ctx.save();
  // Chain shot: individual gold links along the arc, not a dashed line.
  ctx.strokeStyle = 'rgba(255,214,120,0.9)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (const p of points) ctx.lineTo(p.x, p.y);
  ctx.stroke();
  for (const p of points) {
    ctx.fillStyle = '#ffd24a';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7a4a10';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  const last = points[points.length - 1];
  ctx.fillStyle = '#ffd24a';
  ctx.beginPath();
  ctx.arc(last.x, last.y, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7a4a10';
  ctx.lineWidth = 1;
  ctx.stroke();
  if (label) placeLabel(ctx, last.x, last.y - 18, label);
  ctx.restore();
}

export function drawCannonArc(ctx, points, label) {
  paintCannonArc(ctx, points, label);
}

// A parchment trade panel (port / prize): gradient paper, dark ink border,
// gold-ruled title. Returns nothing; callers write lines inside with panelText.
export function drawTradePanel(ctx, x, y, w, h, title) {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, '#f6ead0');
  g.addColorStop(0.5, '#efe0bd');
  g.addColorStop(1, '#e0cda0');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.fill();
  ctx.strokeStyle = '#2c2416';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(180,140,60,0.9)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 3, w - 6, h - 6, 3);
  ctx.stroke();
  if (title) {
    ctx.fillStyle = '#2c2416';
    ctx.font = 'italic bold 13px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(title, x + 9, y + 17);
    ctx.strokeStyle = '#b08c3c';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 9, y + 21);
    ctx.lineTo(x + w - 9, y + 21);
    ctx.stroke();
  }
}

export function drawDockedPanel(ctx, x, y, w, h, title) {
  drawTradePanel(ctx, x, y, w, h, title);
}
