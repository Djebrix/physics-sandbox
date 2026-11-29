// main.ts — Tumbleworks hand-in program (Node 22, standard library only).
// Copies this repository's game/ and screenshots/ into /output (or
// MAKEFUN_OUTPUT_DIR when set) and writes /output/dossier.json with
// buildDossier from the vendored make.fun library, so the judge can read the
// game. Runs twice must write the same bytes: everything here is a plain
// copy plus a deterministic dossier build, no timestamps, no randomness.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, existsSync, mkdirSync, writeFileSync, readdirSync, lstatSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Fresh output: game/ and screenshots/ are copied whole, nothing else.
mkdirSync(outDir, { recursive: true });
cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

// The scorer's caps for a game entry: at most 4 screenshots of 256 KiB,
// game/ at most 993 files and directories and 48 MiB, paths at most 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
  console.log(`dossier written to ${join(outDir, 'dossier.json')}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error(listRefusals(outDir, caps).join('\n'));
  process.exitCode = 1;
}

/** Every cap the entry breaks, one line each — the same walk buildDossier does. */
function listRefusals(dir: string, caps: DossierCaps): string[] {
  const found: string[] = [];
  const gameDir = join(dir, 'game');
  let entries = 0;
  let bytes = 0;
  const walk = (path: string) => {
    for (const e of readdirSync(path, { withFileTypes: true })) {
      entries++;
      const full = join(path, e.name);
      const st = lstatSync(full);
      if (st.isDirectory()) walk(full);
      else if (st.isFile()) bytes += st.size;
      else found.push(`dossier: game/${e.name} is not a plain file`);
      if (Buffer.byteLength(full.slice(gameDir.length + 1)) > 1000) {
        found.push(`dossier cap: game/${e.name} path over 1000 bytes`);
      }
    }
  };
  try { walk(gameDir); } catch { found.push('dossier: game/ cannot be read'); }
  if (entries > 993) found.push(`dossier cap: game/ has ${entries} entries (max 993)`);
  if (bytes > 50331648) found.push(`dossier cap: game/ is ${bytes} bytes (max 50331648)`);
  const shots = join(dir, 'screenshots');
  try {
    const names = readdirSync(shots).filter((n) => !n.startsWith('.')).sort();
    if (names.length === 0) found.push('dossier: screenshots/ holds no image');
    if (names.length > 4) found.push(`dossier cap: screenshots/ has ${names.length} files (max 4)`);
    for (const n of names) {
      if (lstatSync(join(shots, n)).size > 262144) found.push(`dossier cap: screenshots/${n} over 256 KiB`);
    }
  } catch {
    found.push('dossier: screenshots/ cannot be read');
  }
  return found;
}
