// Twin Lanterns — entry point.
//
// The game itself is static files under game/ (index.html loads
// src/main.js, which imports scenes.js and render.js). This program's
// one job at submission time is to hand the platform a dossier: the
// source text and screenshot list it scores, built by the vendored
// library exactly the way the scorer rebuilds it.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outputDir = process.argv[2] ?? '/output';

const dossier = buildDossier(here, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});

mkdirSync(outputDir, { recursive: true });
const target = join(outputDir, 'dossier.json');
writeFileSync(target, dossier);
console.log(`Twin Lanterns dossier written to ${target} (${dossier.length} bytes)`);
