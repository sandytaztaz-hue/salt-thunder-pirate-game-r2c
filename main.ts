// Entrypoint for the make.fun entry.
// It gathers the game and its screenshots into the output folder
// and writes the dossier that describes the entry.
// Run by the kit's Node runtime; uses only the Node standard library.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// The repository root is the folder that holds this file.
const repoRoot = path.dirname(fileURLToPath(import.meta.url));

// The kit tells us where to put the finished entry; fall back to /output.
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Start from a clean output folder.
rmSync(outputDir, { recursive: true, force: true });
mkdirSync(outputDir, { recursive: true });

// Both input folders must be present under the repository root.
const gameDir = path.join(repoRoot, 'game');
const screenshotsDir = path.join(repoRoot, 'screenshots');
if (!existsSync(gameDir) || !statSync(gameDir).isDirectory()) {
  throw new Error(`Missing required directory: ${gameDir}`);
}
if (!existsSync(screenshotsDir) || !statSync(screenshotsDir).isDirectory()) {
  throw new Error(`Missing required directory: ${screenshotsDir}`);
}

// The screenshots folder must hold exactly four image files.
const imageFiles = readdirSync(screenshotsDir)
  .filter((name) => /\.(png|jpe?g)$/i.test(name))
  .sort();
if (imageFiles.length !== 4) {
  throw new Error(`Expected 4 screenshots, found ${imageFiles.length}`);
}

// No single screenshot may be larger than 256 KiB.
const maxScreenshotBytes = 262144;
for (const name of imageFiles) {
  const filePath = path.join(screenshotsDir, name);
  const size = statSync(filePath).size;
  if (size > maxScreenshotBytes) {
    throw new Error(`Screenshot ${name} is ${size} bytes, over the ${maxScreenshotBytes} byte limit`);
  }
}

// Copy the game and the screenshots into the output folder.
cpSync(gameDir, path.join(outputDir, 'game'), { recursive: true });
cpSync(screenshotsDir, path.join(outputDir, 'screenshots'), { recursive: true });

// Build the dossier from the repository contents.
const dossier = await buildDossier(repoRoot, {
  text_max_bytes: 1000000,
  screenshots: { max: 4, max_bytes: 262144 },
});

// Save the dossier as indented JSON with a trailing newline.
writeFileSync(
  path.join(outputDir, 'dossier.json'),
  JSON.stringify(dossier, null, 2) + '\n',
);
