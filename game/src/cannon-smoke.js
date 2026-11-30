// Cannon smoke: seeded, deterministic powder clouds. Fresh code for the rebuild.
// Puffs live in screen space (the staging code places them off the gunports),
// so a screenshot seed always paints the same cloud.
export function createSeededRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomRange(rand, min, max) {
  return min + rand() * (max - min);
}

export function createPuff(x, y, vx, vy, radius, life, maxLife) {
  return {
    x, y, vx, vy,
    radius,
    life: life ?? 0,
    maxLife: maxLife ?? 1.6,
    seed: Math.random(),
  };
}

export function puffAlpha(puff) {
  const t = Math.min(1, puff.life / puff.maxLife);
  if (t < 0.12) return (t / 0.12) * 0.85;
  return 0.85 * (1 - t);
}

export function createSmokeSystem(options = {}) {
  const rand = createSeededRandom(options.seed ?? 7);
  const system = {
    rand,
    puffs: [],
    windX: options.windX ?? 14,
    windY: options.windY ?? 4,
  };
  // Convenience methods the staging code and renderer use directly.
  system.fireBroadside = (gunports, angle, opts) => fireBroadside(system, gunports, angle, opts);
  system.trail = (points, opts) => spawnTrail(system, points, opts);
  system.burst = (x, y, angle, opts) => spawnBurst(system, x, y, angle, opts);
  system.update = (dt) => stepSmoke(system, dt);
  system.step = (dt) => stepSmoke(system, dt);
  system.draw = (ctx) => drawSmoke(system, ctx);
  return system;
}

export function spawnBurst(system, x, y, angle, options = {}) {
  const count = options.count ?? 9;
  const rand = system.rand;
  for (let i = 0; i < count; i += 1) {
    const spread = randomRange(rand, -0.55, 0.55);
    const speed = randomRange(rand, 26, 78);
    const a = angle + spread;
    const r = randomRange(rand, 10, 26);
    system.puffs.push(createPuff(
      x + randomRange(rand, -8, 8),
      y + randomRange(rand, -6, 6),
      Math.cos(a) * speed + system.windX * 0.4,
      Math.sin(a) * speed * 0.5 - randomRange(rand, 2, 14),
      r,
      randomRange(rand, -0.25, 0),
      randomRange(rand, 1.3, 2.1),
    ));
  }
  trimPuffs(system);
  return system.puffs.length;
}

export function fireBroadside(system, gunports, angle, options = {}) {
  let total = 0;
  for (const port of gunports) {
    total += spawnBurst(system, port.x, port.y, angle, {
      count: options.perGun ?? 6,
    });
  }
  return total;
}

export function spawnTrail(system, points, options = {}) {
  const step = options.step ?? 3;
  const rand = system.rand;
  for (let i = 0; i < points.length; i += step) {
    const p = points[i];
    system.puffs.push(createPuff(
      p.x + randomRange(rand, -4, 4),
      p.y + randomRange(rand, -4, 4),
      system.windX * 0.3,
      -randomRange(rand, 2, 8),
      randomRange(rand, 4, 9),
      randomRange(rand, 0.1, 0.5),
      randomRange(rand, 0.9, 1.4),
    ));
  }
  trimPuffs(system);
  return system.puffs.length;
}

export function stepSmoke(system, dt) {
  for (const puff of system.puffs) {
    puff.life += dt;
    puff.x += puff.vx * dt + system.windX * dt * 0.35;
    puff.y += puff.vy * dt;
    puff.vx *= 1 - dt * 0.7;
    puff.vy *= 1 - dt * 0.5;
    puff.vy -= 6 * dt;
    puff.radius += dt * 16;
  }
  system.puffs = system.puffs.filter((p) => p.life < p.maxLife);
}

export function trimPuffs(system) {
  if (system.puffs.length > 220) system.puffs.splice(0, system.puffs.length - 220);
}

// Soft multi-layer smoke: a bright core, a grey middle and a transparent edge,
// drawn as stacked radial gradients — never a flat white blob.
export function drawSmoke(system, ctx) {
  if (!system || !system.puffs) return;
  for (const puff of system.puffs) {
    const alpha = puffAlpha(puff);
    if (alpha <= 0.01) continue;
    const r = puff.radius;
    const g = ctx.createRadialGradient(puff.x, puff.y, r * 0.08, puff.x, puff.y, r);
    g.addColorStop(0, `rgba(255,252,240,${(alpha * 0.95).toFixed(3)})`);
    g.addColorStop(0.45, `rgba(226,222,210,${(alpha * 0.75).toFixed(3)})`);
    g.addColorStop(0.8, `rgba(168,164,152,${(alpha * 0.35).toFixed(3)})`);
    g.addColorStop(1, 'rgba(150,146,136,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(puff.x, puff.y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Gunport positions along a gun deck from bow to stern (screen space).
export function broadsideGunports(bow, stern, guns) {
  const ports = [];
  for (let i = 0; i < guns; i += 1) {
    const t = guns === 1 ? 0.5 : i / (guns - 1);
    ports.push({
      x: bow.x + (stern.x - bow.x) * t,
      y: bow.y + (stern.y - bow.y) * t,
    });
  }
  return ports;
}

// Points along a lofted shot arc in screen space, for a smoke trail.
export function sampleShotArc(from, to, samples, lift) {
  const points = [];
  const n = Math.max(2, samples);
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    points.push({
      x: from.x + (to.x - from.x) * t,
      y: from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * lift,
      t,
    });
  }
  return points;
}
