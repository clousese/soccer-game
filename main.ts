// Sunday League Showdown — a make.fun best-soccer-game entry (Node 22,
// standard library only). The game is this directory's game/ folder: plain
// static files a desktop browser loads offline (game/index.html and its ES
// modules, no library, no network request). This program hands it in: it
// copies game/ and screenshots/ from beside this file to /output and writes
// /output/dossier.json with the vendored make.fun library.
//
// The grader runs `node /bot/main.ts` with its working directory at `/`
// (never /bot), so the repository is located from import.meta.url, never
// from process.cwd(). /output is pre-created and owned by root: this program
// never removes, renames, recreates or chmods /output itself — it only
// clears and rewrites what is inside it. /bot is read-only (files 0444,
// directories 0555) and cpSync copies those modes, so every copied file is
// re-moded to 0644 and every directory to 0755 after the copy.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync, readdirSync, rmSync, chmodSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Clear what is inside /output, never /output itself.
mkdirSync(out, { recursive: true });
for (const entry of readdirSync(out)) {
  rmSync(join(out, entry), { recursive: true, force: true });
}

cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The copy inherits /bot's read-only modes; every file left in /output
// must be 0644 and every directory 0755 — including the copied roots
// themselves, which the walk below re-modes last.
function reMode(dir: string): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      reMode(path);
    } else if (entry.isFile()) {
      chmodSync(path, 0o644);
    }
  }
  chmodSync(dir, 0o755);
}
reMode(join(out, 'game'));
reMode(join(out, 'screenshots'));

// The scorer's own caps: only text_max_bytes shapes the bytes; the others
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files in
// all, or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  chmodSync(join(out, 'dossier.json'), 0o644);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; print every one we can find,
  // each path with the cap it is over, and exit 1. The grader keeps a run's
  // output from you, so a local run (above) is where you read this.
  console.error(refusalReport(out, caps, err));
  process.exitCode = 1;
}

// ---- dossier refusals: a short check of the same caps buildDossier uses ----

function refusalReport(dir: string, caps: DossierCaps, err: Error): string {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');
  const gameDir = join(dir, 'game');
  if (!existsSync(gameDir)) {
    found.push('dossier: game/ is missing or not a directory');
  } else {
    let entries = 0;
    let bytes = 0;
    const stack: string[] = [''];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      for (const e of readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true })) {
        const path = rel === '' ? e.name : `${rel}/${e.name}`;
        entries++;
        if (Buffer.byteLength(path) > (caps.game_path_max_bytes ?? 1000)) {
          found.push(`dossier cap: game/${path} is a path of ${n(Buffer.byteLength(path))} bytes`);
        }
        if (e.isDirectory()) stack.push(path);
        else if (e.isFile()) bytes += statSync(join(gameDir, path)).size;
        else found.push(`dossier: game/${path} is a symbolic link or special file`);
      }
    }
    if (entries > (caps.game_max_files ?? 993)) found.push(`dossier cap: game/ has ${n(entries)} files and directories (max ${n(caps.game_max_files ?? 993)})`);
    if (bytes > (caps.game_max_bytes ?? 50331648)) found.push(`dossier cap: game/'s files come to ${n(bytes)} bytes (max ${n(caps.game_max_bytes ?? 50331648)})`);
    const index = join(gameDir, 'index.html');
    if (!existsSync(index)) found.push('dossier: game/index.html is missing');
    else if (statSync(index).size > 1048576) found.push(`dossier cap: game/index.html is ${n(statSync(index).size)} bytes (max 1,048,576)`);
  }
  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir)) {
    found.push('dossier: screenshots/ is missing or not a directory');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
    if (shots.length > (caps.screenshots?.max ?? 4)) found.push(`dossier cap: screenshots/ has ${n(shots.length)} files (max ${n(caps.screenshots?.max ?? 4)})`);
    for (const name of shots) {
      const size = statSync(join(shotsDir, name)).size;
      if (size > (caps.screenshots?.max_bytes ?? 262144)) {
        found.push(`dossier cap: screenshots/${name} is ${n(size)} bytes (max ${n(caps.screenshots?.max_bytes ?? 262144)})`);
      }
    }
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
