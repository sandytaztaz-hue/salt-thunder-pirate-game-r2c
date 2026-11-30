// The sea: wind, waves, squalls, the storm clock and Gorm's cycle.
// Fresh code for the Salt & Thunder rebuild — every number is ours.
import { STORM_SECONDS, WIND } from './config.js';

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// How well a heading catches the wind (0.35 in irons, 1.0 on a beam reach,
// 0.8 running dead downwind). Wind angle is the direction the wind blows TOWARD.
export function sailEfficiency(heading, windAngle) {
  const d = Math.abs(angleDiff(heading, windAngle));
  let eff = 0.35 + 0.65 * Math.abs(Math.sin(d));
  if (d > 2.6) eff = Math.max(eff, 0.8);
  return eff;
}

export function createSea(random) {
  // Seeded wave phases so the same seed always paints the same water.
  const waves = [];
  for (let i = 0; i < 46; i += 1) {
    waves.push({
      x: random() * 2600,
      y: random() * 1000,
      len: 26 + random() * 54,
      phase: random() * Math.PI * 2,
      speed: 0.4 + random() * 0.9,
    });
  }
  const squalls = [
    { x: 500, y: 420, r: 90 },
    { x: 1100, y: 560, r: 70 },
    { x: 300, y: 300, r: 60 },
  ];
  return {
    random,
    time: 0,
    windAngle: WIND.angle,
    windKnots: WIND.knots,
    stormIn: STORM_SECONDS,
    stormActive: false,
    rain: 0,
    waves,
    squalls,
    whirlpool: { x: 1450, y: 820, pull: 26 },
    gorm: { state: 'deep', timer: 14, depth: 46, x: 1900, y: 300, slamIn: 0 },
  };
}
export function stepSea(sea, dt) {
  sea.time += dt;
  if (!sea.stormActive) {
    sea.stormIn -= dt;
    if (sea.stormIn <= 0) {
      sea.stormActive = true;
      sea.rain = 1;
    }
  } else if (sea.rain < 1) {
    sea.rain = Math.min(1, sea.rain + dt * 0.2);
  }
  // The wind veers slowly across the voyage.
  sea.windAngle += Math.sin(sea.time * 0.008) * dt * 0.01;
  sea.windKnots = Math.max(8, Math.min(22, 15 + Math.sin(sea.time * 0.02) * 4));
  // Squalls drift downwind.
  for (const sq of sea.squalls) {
    sq.x += Math.cos(sea.windAngle) * 6 * dt;
    sq.y += Math.sin(sea.windAngle) * 6 * dt;
    if (sq.x > 2600) sq.x -= 2600;
    if (sq.y > 1000) sq.y -= 1000;
    if (sq.x < 0) sq.x += 2600;
    if (sq.y < 0) sq.y += 1000;
  }
  // Gorm's clock: deep, then surfaced with a slam countdown, then deep again.
  const gorm = sea.gorm;
  gorm.timer -= dt;
  if (gorm.state === 'surfaced' && gorm.slamIn > 0) gorm.slamIn -= dt;
  if (gorm.state === 'surfaced' && gorm.timer <= 0) {
    gorm.state = 'deep';
    gorm.timer = 16;
    gorm.depth = 46;
  }
  if (gorm.state === 'slamming' && gorm.timer <= 0) {
    gorm.state = 'deep';
    gorm.timer = 18;
    gorm.depth = 46;
  }
}

// Storm clock as M:SS, counting down to the front.
export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
