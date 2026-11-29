// Ember Clash — the hand-in program (Node 22, standard library only).
//
// The game is this directory's game/ folder: plain static files a desktop
// browser loads offline (game/index.html and its ES modules, no library, no
// network request). This program copies game/ and screenshots/ from beside
// itself to /output and writes /output/dossier.json, the summary the judge
// reads, with the vendored make.fun library (vendor/makefun-game.ts).
//
// It checks the entry against the scorer's caps before it writes the
// dossier, so a local run reports the same refusals the gate would, and it
// writes the same bytes on every run: the grader runs it twice and the two
// runs must match.
//
//   Serve the game locally with `node serve.ts`, then open http://localhost:8080.
//   Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//     mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, openSync, closeSync, readSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, type DossierCaps } from './vendor/makefun-game.ts';

// The scorer's own caps for a game entry: at most 4 screenshots of 256 KiB,
// at most 993 files and directories in game/ totalling 48 MiB, every path
// under 1000 bytes, and the dossier's text capped at 160 KiB.
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const OUT = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

interface EntryInfo { path: string; bytes: number; isDir: boolean; isFile: boolean }

/** Every entry under `dir`, relative paths, depth-first. */
function walk(dir: string, rel = ''): EntryInfo[] {
  const found: EntryInfo[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
    const st = lstatSync(join(dir, entry.name));
    found.push({ path, bytes: st.size, isDir: entry.isDirectory(), isFile: entry.isFile() });
    if (entry.isDirectory()) found.push(...walk(join(dir, entry.name), path));
  }
  return found;
}

function isPngOrJpeg(path: string): boolean {
  const head = Buffer.alloc(8);
  const fd = openSync(path, 'r');
  try {
    readSync(fd, head, 0, 8, 0);
  } finally {
    closeSync(fd);
  }
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return head.equals(png) || (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff);
}

/**
 * Every way this entry would fail the gate's caps, one line each, or an
 * empty list when it passes. Checks only what buildDossier and the scorer
 * check: the shape of game/ and screenshots/, never the game's content.
 */
function entryProblems(outDir: string): string[] {
  const problems: string[] = [];
  const gameDir = join(outDir, 'game');
  if (!existsSync(gameDir) || !lstatSync(gameDir).isDirectory()) {
    return ['game/ is missing or not a directory (the playable game, index.html at its root)'];
  }
  const entries = walk(gameDir);
  if (entries.length > CAPS.game_max_files) {
    problems.push(`game/ has ${entries.length} files and directories (max ${CAPS.game_max_files})`);
  }
  const totalBytes = entries.filter((e) => e.isFile).reduce((sum, e) => sum + e.bytes, 0);
  if (totalBytes > CAPS.game_max_bytes) {
    problems.push(`game/'s files come to ${totalBytes} bytes (max ${CAPS.game_max_bytes})`);
  }
  for (const e of entries) {
    if (!e.isDir && !e.isFile) problems.push(`game/${e.path} is a symbolic link or special file (game/ holds plain files and directories only)`);
    if (Buffer.byteLength(e.path) > CAPS.game_path_max_bytes) problems.push(`game/${e.path} is a path of ${Buffer.byteLength(e.path)} bytes (max ${CAPS.game_path_max_bytes})`);
  }
  const index = entries.find((e) => e.path === 'index.html');
  if (!index) problems.push('game/index.html is missing (the page a browser opens)');
  else if (index.bytes > 1048576) problems.push(`game/index.html is ${index.bytes} bytes (max 1048576)`);

  const shotsDir = join(outDir, 'screenshots');
  if (!existsSync(shotsDir) || !lstatSync(shotsDir).isDirectory()) {
    problems.push('screenshots/ is missing or not a directory (3 or 4 PNG or JPEG screenshots, the first by name the cover)');
    return problems;
  }
  const shots = readdirSync(shotsDir, { withFileTypes: true })
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();
  if (shots.length < 3) problems.push(`screenshots/ holds ${shots.length} images (at least 3)`);
  if (shots.length > CAPS.screenshots.max) problems.push(`screenshots/ holds ${shots.length} images (max ${CAPS.screenshots.max})`);
  for (const name of shots) {
    const path = join(shotsDir, name);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) problems.push(`screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    if (lstatSync(path).size > CAPS.screenshots.max_bytes) problems.push(`screenshots/${name} is ${lstatSync(path).size} bytes (max ${CAPS.screenshots.max_bytes})`);
    if (!isPngOrJpeg(path)) problems.push(`screenshots/${name} is neither a PNG nor a JPEG`);
  }
  return problems;
}

function handIn(): void {
  // A stale output from an earlier run must not leak into this one. Never
  // remove OUT itself: in the grader it is a mount point, and removing the
  // directory fails (EBUSY) — only clear its contents, entry by entry.
  mkdirSync(OUT, { recursive: true });
  for (const name of readdirSync(OUT)) {
    rmSync(join(OUT, name), { recursive: true, force: true });
  }
  cpSync(join(ROOT, 'game'), join(OUT, 'game'), { recursive: true });
  mkdirSync(join(OUT, 'screenshots'), { recursive: true });
  if (existsSync(join(ROOT, 'screenshots'))) {
    cpSync(join(ROOT, 'screenshots'), join(OUT, 'screenshots'), { recursive: true });
  }

  const problems = entryProblems(OUT);
  if (problems.length > 0) {
    console.error(`main.ts: no dossier.json written: this entry fails the gate's caps (${problems.length} reason${problems.length === 1 ? '' : 's'}):`);
    for (const line of problems) console.error(`  ${line}`);
    process.exitCode = 1;
    return;
  }

  try {
    writeFileSync(join(OUT, 'dossier.json'), buildDossier(OUT, CAPS));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    // buildDossier stops at its first refusal; print every cap problem too.
    const found = entryProblems(OUT);
    console.error('main.ts: no dossier.json written: buildDossier refuses this entry:');
    for (const line of found) console.error(`  ${line}`);
    console.error(`  (buildDossier stopped at the first it met: ${err.message})`);
    process.exitCode = 1;
    return;
  }
  const dossierBytes = lstatSync(join(OUT, 'dossier.json')).size;
  const shotCount = readdirSync(join(OUT, 'screenshots')).filter((n) => !n.startsWith('.')).length;
  console.log(`main.ts: wrote ${OUT}/dossier.json (${dossierBytes} bytes) from game/ and ${shotCount} screenshots.`);
  if (dossierBytes > DOSSIER_MAX_BYTES || shotCount > DOSSIER_MAX_IMAGES) {
    console.error('main.ts: dossier over its own cap — see buildDossier.');
    process.exitCode = 1;
  }
}

handIn();
