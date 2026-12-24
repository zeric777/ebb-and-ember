// Hands in Ebb & Ember: copies game/ and screenshots/ beside this file to the output directory and
// writes dossier.json there with make.fun's own library. Node 22, standard library only.
// Outside the grader:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repository = fileURLToPath(new URL('.', import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** The scorer's caps for this bounty, so a local run refuses what the gate would. */
const limits: DossierCaps = {
  text_max_bytes: 160 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

mkdirSync(output, { recursive: true });
for (const folder of ['game', 'screenshots']) cpSync(join(repository, folder), join(output, folder), { recursive: true });

try {
  const dossier = buildDossier(output, limits);
  writeFileSync(join(output, 'dossier.json'), dossier);
  const shots = readdirSync(join(output, 'screenshots')).map((name) => `${name} (${statSync(join(output, 'screenshots', name)).size} bytes)`);
  console.log(`dossier.json: ${dossier.length} bytes; screenshots: ${shots.join(', ')}`);
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  console.error(`No dossier written: ${error.message}`);
  process.exitCode = 1;
}
