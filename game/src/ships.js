// Ships: sailing physics, heel, damage. Fresh code for the rebuild.
import { ENEMIES, PLAYER, SAILS } from './config.js';
import { sailEfficiency } from './sea.js';

export function createPlayerShip() {
  return {
    key: 'kestrel',
    name: PLAYER.name,
    captain: PLAYER.captain,
    kind: 'sloop',
    sail: 'blue',
    x: 420,
    y: 650,
    heading: 0.4,
    speed: 0,
    sailIndex: 2,
    hull: PLAYER.hullMax,
    hullMax: PLAYER.hullMax,
    crew: PLAYER.crewMax,
    crewMax: PLAYER.crewMax,
    powder: PLAYER.powderStart,
    guns: PLAYER.guns,
    reload: 0,
    reloadMax: PLAYER.reloadSeconds,
    bounty: 0,
    sunk: false,
    boarded: false,
    crippled: false,
    fireTimer: 0,
    list: 0,
  };
}

export function createEnemyShip(def) {
  return {
    key: def.key,
    name: def.name,
    captain: def.captain,
    kind: def.kind,
    sail: def.sail,
    x: def.spawn.x,
    y: def.spawn.y,
    heading: Math.PI * 0.75,
    speed: 0,
    sailIndex: 2,
    hull: def.hull,
    hullMax: def.hull,
    crew: 10,
    crewMax: 10,
    powder: 20,
    guns: def.guns,
    reload: 0,
    reloadMax: def.reloadSeconds,
    bounty: def.bounty,
    sunk: false,
    boarded: false,
    crippled: false,
    fireTimer: 4,
    list: 0,
  };
}

export function createEnemies() {
  return ENEMIES.map((def) => createEnemyShip(def));
}

export function createPlayer() {
  return createPlayerShip();
}

export function createEnemy(def) {
  return createEnemyShip(def);
}

export function sailLabel(ship) {
  return SAILS[ship.sailIndex].label;
}

export function getSailLabel(ship) {
  return sailLabel(ship);
}

export function steerShip(ship, dir, dt) {
  const bite = 0.35 + 0.65 * Math.min(1, ship.speed / 90);
  ship.heading += dir * 1.9 * bite * dt;
}

// up=true raises more canvas, up=false reefs down. Returns the new sail label.
export function trimSails(ship, up) {
  if (up) ship.sailIndex = Math.min(SAILS.length - 1, ship.sailIndex + 1);
  else ship.sailIndex = Math.max(0, ship.sailIndex - 1);
  return sailLabel(ship);
}

export function steer(ship, dir, dt) {
  steerShip(ship, dir, dt);
}

// Advance one ship under wind and sails. Returns speed in knots.
export function stepShip(ship, windAngle, windKnots, dt, whirlpool) {
  if (ship.sunk) return 0;
  const sail = SAILS[ship.sailIndex];
  const eff = sailEfficiency(ship.heading, windAngle);
  const target = PLAYER.baseSpeed * sail.factor * eff * (0.55 + windKnots / 30);
  const rate = ship.crippled ? 0.35 : 1;
  ship.speed += (target * rate - ship.speed) * Math.min(1, dt * 0.8);
  ship.x += Math.cos(ship.heading) * ship.speed * dt;
  ship.y += Math.sin(ship.heading) * ship.speed * dt;
  // The whirlpool drags ships toward its centre.
  if (whirlpool && whirlpool.pull > 0) {
    const dx = whirlpool.x - ship.x;
    const dy = whirlpool.y - ship.y;
    const d = Math.hypot(dx, dy);
    if (d > 40 && d < 420) {
      const pull = whirlpool.pull * (1 - d / 420) * dt;
      ship.x += (dx / d) * pull;
      ship.y += (dy / d) * pull;
    }
  }
  ship.x = Math.max(40, Math.min(2560, ship.x));
  ship.y = Math.max(60, Math.min(960, ship.y));
  // Heel: the ship leans away from the wind on a reach.
  const heelTarget = ship.crippled ? 0.22 : 0.06 * Math.sin(ship.heading - windAngle) * sail.factor;
  ship.list += (heelTarget - ship.list) * Math.min(1, dt * 2);
  return ship.speed / 10;
}

// Damage a ship. Returns true when she sinks.
export function applyDamage(ship, hullDamage, crewLoss) {
  ship.hull = Math.max(0, ship.hull - hullDamage);
  if (crewLoss) ship.crew = Math.max(0, ship.crew - crewLoss);
  if (ship.hull > 0 && ship.hull < ship.hullMax * 0.25) ship.crippled = true;
  if (ship.hull <= 0) {
    ship.sunk = true;
    ship.crippled = true;
    return true;
  }
  return false;
}
