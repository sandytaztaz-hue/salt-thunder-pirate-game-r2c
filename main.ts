import { buildDossier } from './vendor/makefun-game.ts';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const gameDir = path.join(repoRoot, 'game');
const shotsDir = path.join(repoRoot, 'screenshots');

if (!fs.existsSync(gameDir) || !fs.statSync(gameDir).isDirectory()) {
  throw new Error('missing required directory: game/ under ' + repoRoot);
}
if (!fs.existsSync(shotsDir) || !fs.statSync(shotsDir).isDirectory()) {
  throw new Error('missing required directory: screenshots/ under ' + repoRoot);
}

const shotFiles = fs.readdirSync(shotsDir).filter(function (f) {
  return /\.(png|jpe?g)$/i.test(f);
});
if (shotFiles.length !== 4) {
  throw new Error('screenshots/ must hold exactly 4 image files, found ' + shotFiles.length);
}
for (const f of shotFiles) {
  const st = fs.statSync(path.join(shotsDir, f));
  if (!st.isFile()) {
    throw new Error('screenshots/ entry is not a file: ' + f);
  }
  if (st.size > 262144) {
    throw new Error('screenshot ' + f + ' is ' + st.size + ' bytes, over the 262144-byte cap');
  }
}

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
fs.cpSync(gameDir, path.join(outDir, 'game'), { recursive: true });
fs.cpSync(shotsDir, path.join(outDir, 'screenshots'), { recursive: true });

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});

fs.writeFileSync(path.join(outDir, 'dossier.json'), dossier);
console.log('dossier written: ' + path.join(outDir, 'dossier.json') + ' (' + dossier.length + ' bytes)');
