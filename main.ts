// FridayFind hand-in for black-friday-deal-finder-01 (Node 22, stdlib only).
//
// The entry is the static site in app/ next to this file: index.html plus
// its stylesheets, scripts and deal data, with no build step and nothing
// loaded over the network. This program copies app/ and screenshots/ into
// the output directory and writes dossier.json there with the vendored
// make.fun library, so the scorer can check the files and the ranking
// can read the screenshots and the source outline.
//
// Run it outside the grader with MAKEFUN_OUTPUT_DIR set:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Inside the grader the output directory is /output. The program writes
// the same bytes on every run: it copies files as they are and never
// stamps a time or a random value into the dossier.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-frontend.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const appDir = join(repoRoot, 'app');
const shotsDir = join(repoRoot, 'screenshots');

// Fail loudly, with the missing path, instead of handing in a half
// entry when the site folder is not where this file expects it.
if (!existsSync(appDir)) throw new Error(`app/ not found beside main.ts: ${appDir}`);
if (!existsSync(join(appDir, 'index.html'))) throw new Error(`app/index.html missing in ${appDir}`);

mkdirSync(outputDir, { recursive: true });
cpSync(appDir, join(outputDir, 'app'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(shotsDir)) {
  cpSync(shotsDir, join(outputDir, 'screenshots'), { recursive: true });
}

// Caps mirror the scorer's own limits: at most 4 screenshots of 256 KiB,
// at most 993 files and 16 MiB under app/, dossier text at most 160 KiB.
const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  app_max_files: 993,
  app_max_bytes: 16777216,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);
