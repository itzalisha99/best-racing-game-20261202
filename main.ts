// Monsoon Grand Prix — the hand-in program (Node 22, standard library only).
//
// It copies this repository's game/ and screenshots/ into the output
// directory and writes /output/dossier.json with the kit's vendored
// library, exactly the summary the judge reads. Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// In the grader MAKEFUN_OUTPUT_DIR is unset and /output is used instead.
//
// The program never changes the output directory itself: in the grader
// /output is a root-owned mount and the program runs as an unprivileged
// user, so chmodding it throws EPERM. It only writes files inside it.

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The game and its screenshots, copied whole. mkdirSync with recursive
// creates the directory when it is missing and leaves it alone when it
// already exists; nothing here ever deletes or re-modes it.
mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps, as the kit's reference gate states them: the
// dossier text is capped at 160 KiB, at most 4 screenshots of 256 KiB
// each, game/ at most 993 files and directories and 48 MiB in all, and no
// path under game/ longer than 1,000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}

// A short summary on stdout, so a local run shows what was handed in:
// the dossier's byte size and the screenshots that went with it.
if (process.exitCode !== 1) {
  const dossierBytes = readFileSync(join(out, 'dossier.json')).byteLength;
  const shotNames = readdirSync(join(out, 'screenshots'))
    .filter((name) => !name.startsWith('.'))
    .sort();
  console.log(`main.ts: wrote dossier.json (${dossierBytes} bytes)`);
  console.log(`main.ts: screenshots: ${shotNames.join(', ')}`);
}
