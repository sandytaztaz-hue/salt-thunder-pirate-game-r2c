// Enemy captains and Gorm. Fresh code for the rebuild.
import { fireBroadside } from './cannons.js';
import { steerShip } from './ships.js';

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// One enemy captain's turn: close to a firing line, hold it, fire, flee crippled.
// Returns 'fired' when a broadside leaves her guns.
export function stepEnemy(enemy, player, cannons, dt) {
  if (enemy.sunk || enemy.boarded) return undefined;
  enemy.fireTimer = Math.max(0, (enemy.fireTimer ?? 0) - dt);
  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  const dist = Math.hypot(dx, dy);
  const bearing = Math.atan2(dy, dx);
  if (enemy.crippled) {
    // Flee: run away from the Kestrel.
    const away = Math.atan2(-dy, -dx);
    steerShip(enemy, Math.sign(angleDiff(away, enemy.heading)) || 0, dt);
    return undefined;
  }
  if (dist > 420) {
    // Close the range.
    steerShip(enemy, Math.sign(angleDiff(bearing, enemy.heading)) || 0, dt);
  } else if (dist < 240) {
    // Too close: open the range a touch.
    steerShip(enemy, -Math.sign(angleDiff(bearing, enemy.heading)) || 0, dt);
  } else {
    // On the firing line: hold a beam reach across the Kestrel.
    const beam = bearing + Math.PI / 2;
    steerShip(enemy, Math.sign(angleDiff(beam, enemy.heading)) || 0, dt * 0.5);
  }
  if (dist < 520 && enemy.reload <= 0 && enemy.powder > 0 && enemy.fireTimer <= 0) {
    fireBroadside(cannons, enemy, player.x, player.y);
    enemy.fireTimer = 6;
    return 'fired';
  }
  return undefined;
}

// Gorm surfaces beside the Kestrel when his deep timer runs out.
export function gormResurface(gorm, player, random) {
  const side = random() < 0.5 ? 1 : -1;
  gorm.x = player.x + side * (260 + random() * 120);
  gorm.y = player.y - 60 - random() * 80;
  gorm.state = 'surfaced';
  gorm.timer = 9;
  gorm.slamIn = 3;
  gorm.depth = 0;
}
