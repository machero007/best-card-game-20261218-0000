// Ember & Tide — entry program (Node 22, standard library only).
// Copies the static browser game in game/ and the screenshots in screenshots/
// next to this file into the output directory, then writes dossier.json there
// with the vendored make.fun library. Deterministic: no clock, no randomness,
// no network; the same input tree always produces byte-identical output.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// then serve out/game (or game/ itself) with any static file server, or open
// game/index.html in desktop Chrome.

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Refuse to copy the entry onto itself, and insist on the 3-4 screenshots
// the bounty asks for before writing anything.
if (resolve(out) === resolve(here)) {
  console.error('Ember & Tide: output directory is the entry directory itself');
  process.exit(1);
}
const shots = existsSync(join(here, 'screenshots'))
  ? readdirSync(join(here, 'screenshots')).filter((n) => /\.(png|jpe?g)$/i.test(n))
  : [];
if (shots.length < 3 || shots.length > 4) {
  console.error('Ember & Tide: expected 3-4 screenshots, found ' + shots.length);
  process.exit(1);
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// Caps the scorer applies, so a local run refuses exactly what grading would.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('Ember & Tide: game/, screenshots/ and dossier.json written to ' + out);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error('Ember & Tide: dossier refused: ' + err.message);
  process.exitCode = 1;
}
