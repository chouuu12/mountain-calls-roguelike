// When the Mountain Calls: the program that hands the game in (Node 22,
// standard library only). It copies game/ and screenshots/ from beside this
// file to /output and writes /output/dossier.json with the vendored make.fun
// game library, unchanged. The gate rebuilds the dossier from the same files
// and compares the two byte for byte, so this program adds nothing of its own.
//
// Serve the game locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The gate's own caps (reference/gate.json): game/ holds at most 993 files and
// directories and 48 MiB, every path at most 1000 bytes; screenshots/ holds at
// most 4 images of at most 256 KiB; dossier.json is at most 1.5 MiB and its
// text of the game's source is capped at 163,840 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('dossier.json written');
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error('Check game/ (993 files / 48 MiB / paths under 1000 bytes), screenshots/ (3-4 images, each under 256 KiB, 1280x480 at most) and that every reference in index.html and its modules is a data: URI or a file inside game/.');
  process.exitCode = 1;
}
