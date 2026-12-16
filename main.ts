// Mistletoe Market — spot the difference in a Christmas village.
//
// This program is the hand-in step for the make.fun bounty
// best-spot-the-difference-game-20261216-0400. The game itself is the static
// site under game/ (open game/index.html in a desktop browser, or serve the
// folder with any static file server — it makes no network requests).
//
// Running this file copies game/ and screenshots/ from beside it into the
// output directory (/output in the grader; MAKEFUN_OUTPUT_DIR anywhere else)
// and writes dossier.json there with buildDossier from the vendored
// make.fun library, which is copied from the kit unchanged.
//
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

// The caps the scorer enforces: at most 4 screenshots of 256 KiB each, a
// game/ tree of at most 993 entries and 48 MiB, paths up to 1000 bytes, and
// a dossier text budget of 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`Mistletoe Market: wrote ${join(out, 'dossier.json')} (${Buffer.byteLength(dossier)} bytes)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`Mistletoe Market: no dossier.json written — ${err.message}`);
  console.error('Check that screenshots/ holds 3-4 PNG/JPEG files of at most 256 KiB each,');
  console.error('and that game/index.html plus its files sit under game/.');
  process.exitCode = 1;
}
