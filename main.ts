/**
 * TRUE SKY — make.fun entry handoff script (Node 22).
 * Copies static offline game assets and verified browser screenshots to the
 * grader output directory and builds the canonical dossier.json manifest.
 */
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const PROJECT_ROOT = fileURLToPath(new URL('.', import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const TRUE_SKY_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function packageTrueSkyEntry(rootDir: string, outDir: string): void {
  mkdirSync(outDir, { recursive: true });

  const gameSrc = join(rootDir, 'game');
  const shotsSrc = join(rootDir, 'screenshots');

  cpSync(gameSrc, join(outDir, 'game'), { recursive: true });
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  if (existsSync(shotsSrc)) {
    cpSync(shotsSrc, join(outDir, 'screenshots'), { recursive: true });
  }

  try {
    const dossierPayload = buildDossier(outDir, TRUE_SKY_CAPS);
    writeFileSync(join(outDir, 'dossier.json'), dossierPayload);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`TRUE SKY dossier error: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

packageTrueSkyEntry(PROJECT_ROOT, OUTPUT_DIR);
