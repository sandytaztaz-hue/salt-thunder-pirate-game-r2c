// Ship sprites: the approved PNG art, green-screen keyed at load so the ship
// floats on our own painted sea. Fresh code for the rebuild.
// Resolved against this module's URL, so the art loads from src/assets/
// no matter what page path the game is served from.
const FILES = {
  kestrel: new URL('./assets/kestrel.png', import.meta.url).href,
  eel: new URL('./assets/red-eel.png', import.meta.url).href,
  'red-eel': new URL('./assets/red-eel.png', import.meta.url).href,
  'red-eel-crippled': new URL('./assets/red-eel-crippled.png', import.meta.url).href,
  gale: new URL('./assets/red-eel.png', import.meta.url).href,
  tide: new URL('./assets/black-tide.png', import.meta.url).href,
  'black-tide': new URL('./assets/black-tide.png', import.meta.url).href,
};

const cache = new Map();
let readyResolve;
export const spritesReady = new Promise((resolve) => { readyResolve = resolve; });
let loadedCount = 0;
const totalFiles = new Set(Object.values(FILES)).size;

function keyGreen(img) {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  const data = g.getImageData(0, 0, c.width, c.height);
  const px = data.data;
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i];
    const gg = px[i + 1];
    const b = px[i + 2];
    // Pure green screen: strong green, weak red and blue.
    if (gg > 140 && gg > r + 60 && gg > b + 60) {
      px[i + 3] = 0;
    }
  }
  g.putImageData(data, 0, 0);
  return c;
}

// The Kestrel flies blue sails: tint just the sail band of her keyed sprite
// toward sea-blue, leaving hull, rigging and deck untouched.
function tintSailsBlue(keyed) {
  const c = document.createElement('canvas');
  c.width = keyed.width;
  c.height = keyed.height;
  const g = c.getContext('2d');
  g.drawImage(keyed, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  const grad = g.createLinearGradient(0, keyed.height * 0.18, 0, keyed.height * 0.68);
  grad.addColorStop(0, 'rgba(28,76,168,0.62)');
  grad.addColorStop(0.6, 'rgba(28,76,168,0.48)');
  grad.addColorStop(1, 'rgba(28,76,168,0.22)');
  g.fillStyle = grad;
  g.fillRect(keyed.width * 0.24, keyed.height * 0.14, keyed.width * 0.68, keyed.height * 0.58);
  g.globalCompositeOperation = 'source-over';
  return c;
}

function loadOne(file) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      let keyed = keyGreen(img);
      if (file.includes('kestrel')) keyed = tintSailsBlue(keyed);
      loadedCount += 1;
      if (loadedCount >= totalFiles && readyResolve) readyResolve(true);
      resolve(keyed);
    };
    img.onerror = () => {
      loadedCount += 1;
      if (loadedCount >= totalFiles && readyResolve) readyResolve(true);
      resolve(null);
    };
    img.src = file;
  });
}

// Eagerly start loading every sprite at import so spritesReady means loaded.
for (const file of new Set(Object.values(FILES))) {
  if (!cache.has(file)) cache.set(file, loadOne(file));
}

export function spritesLoaded() {
  return loadedCount >= totalFiles;
}

function imageFor(key) {
  const file = FILES[key] || FILES.kestrel;
  if (!cache.has(file)) cache.set(file, loadOne(file));
  return cache.get(file);
}

export function shipImage(key) {
  return imageFor(key);
}

// Draw a ship sprite. The anchor is the gun deck: gx, gy is the centre of the
// gun-deck line in screen space and w is the drawn width; the sprite's gun
// ports sit at 0.84 of its height and its waterline at 0.90, so the staging
// code's smoke lands exactly on the guns. flip mirrors the ship (bow to the
// right). heel leans her. Returns false while the art is still loading.
export function drawShipSprite(ctx, opts) {
  const img = opts.image || null;
  const key = opts.key || opts.ship || 'kestrel';
  const promise = img ? Promise.resolve(img) : imageFor(key);
  const holder = drawShipSprite._pending || (drawShipSprite._pending = new Map());
  const cacheKey = img ? 'direct' : (FILES[key] || FILES.kestrel);
  if (!holder.has(cacheKey)) {
    holder.set(cacheKey, null);
    promise.then((canvas) => holder.set(cacheKey, canvas));
  }
  const art = holder.get(cacheKey);
  if (!art) return false;
  const w = opts.w || opts.width || 220;
  const h = w * (art.height / art.width);
  const gx = opts.gx ?? opts.x ?? 0;
  const gy = opts.gy ?? opts.y ?? 0;
  ctx.save();
  ctx.translate(gx, gy);
  if (opts.heel) ctx.rotate(opts.heel);
  if (opts.flip) ctx.scale(-1, 1);
  // Warm sunset light on the art, and a soft contact shadow under the hull.
  ctx.drawImage(art, -w * 0.58, -h * 0.84, w, h);
  ctx.restore();
  return true;
}
