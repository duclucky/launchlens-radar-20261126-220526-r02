import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-board.ts';
import './dashboard/model.js';
import './dashboard/plans.js';

const home = fileURLToPath(new URL('.', import.meta.url));
const caps = {
  text_max_bytes: 65_536,
  screenshots: { max: 4, max_bytes: 524_288 },
  dashboard: { max_files: 400, max_bytes: 4_194_304 }
};
const shots = ['1-board.jpg', '2-detail.jpg', '3-filtered.jpg'];

function args(argv: string[]) {
  const flags = new Map<string, string>();
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    if (!['--input', '--output-dir', '--preview', '--help'].includes(flag)) throw new Error('Unknown argument: ' + flag);
    if (flags.has(flag)) throw new Error('Duplicate argument: ' + flag);
    let value = '';
    if (flag === '--input' || flag === '--output-dir') {
      value = argv[++i];
      if (!value || value.startsWith('--')) throw new Error(flag + ' requires a path');
    }
    flags.set(flag, value);
  }
  return flags;
}

function readSnapshot(arg: string) {
  let bytes: Buffer;
  try {
    const path = statSync(arg).isDirectory() ? join(arg, 'snapshot.json') : arg;
    const metadata = statSync(path);
    if (!metadata.isFile() || metadata.size > 16 * 1024 * 1024) throw new Error('not a bounded file');
    bytes = readFileSync(path);
  } catch {
    throw new Error('Cannot read input as a snapshot file: ' + arg);
  }
  try {
    const raw = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    return { raw, hash: createHash('sha256').update(bytes).digest('hex') };
  } catch {
    throw new Error('Invalid snapshot: expected UTF-8 JSON');
  }
}

function inside(parent: string, path: string) {
  const rel = relative(parent, path);
  return rel === '' || (!isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + sep));
}

function outputDir(requested: string) {
  const out = resolve(requested);
  const repo = realpathSync(home);
  function intended(path: string): string {
    if (existsSync(path)) return realpathSync(path);
    const parent = resolve(path, '..');
    return join(intended(parent), relative(parent, path));
  }
  const real = intended(out);
  if (inside(repo, real) || inside(real, repo)) throw new Error('Output must be outside the source repository and not contain it');
  if (existsSync(out) && (!lstatSync(out).isDirectory() || readdirSync(out).length)) {
    throw new Error('Use an empty output directory: ' + out);
  }
  return out;
}

function dataScript(boardText: string) {
  const escapes: Record<string, string> = { '<': '\\u003c', '>': '\\u003e', '&': '\\u0026', '\u2028': '\\u2028', '\u2029': '\\u2029' };
  return 'globalThis.LaunchlensData = ' + boardText.replace(/[<>&\u2028\u2029]/g, ch => escapes[ch]) + ';\n';
}

function main() {
  const flags = args(process.argv.slice(2));
  if (flags.has('--help')) {
    console.log('node main.ts [--input file-or-directory] [--output-dir empty-directory] [--preview]');
    return;
  }
  const { raw, hash } = readSnapshot(resolve(flags.get('--input') ?? '/input/snapshot.json'));
  const { LaunchlensModel, LaunchlensPlans } = globalThis as typeof globalThis & {
    LaunchlensModel: { compose: (s: unknown) => { rows: { implied_value_usd: number }[] } };
    LaunchlensPlans: { plan: (row: unknown) => { steps: string[] } };
  };
  const data = LaunchlensModel.compose(raw);
  if (data.rows.length < 100 || data.rows.length > 4000 || data.rows[0].implied_value_usd === data.rows.at(-1)?.implied_value_usd) {
    throw new Error('Board needs 100–4000 usable rows and at least two distinct values');
  }
  const rows = data.rows.map(row => {
    const { steps, ...plan } = LaunchlensPlans.plan(row);
    return { ...row, plan, farm_steps: steps };
  });
  const board = JSON.stringify({ ...data, snapshot_sha256: hash, rows });
  if (Buffer.byteLength(board, 'utf8') + 1 > 8 * 1024 * 1024) throw new Error('Board is over 8 MiB');
  const out = outputDir(flags.get('--output-dir') ?? process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
  const preview = flags.has('--preview');
  if (!preview) {
    for (const name of shots) {
      const path = join(home, 'screenshots', name);
      if (!existsSync(path) || !lstatSync(path).isFile()) throw new Error('Missing native capture: ' + name + '. Use --preview before making captures.');
    }
  }
  mkdirSync(out, { recursive: true });
  cpSync(join(home, 'dashboard'), join(out, 'dashboard'), { recursive: true, errorOnExist: true, force: false });
  writeFileSync(join(out, 'board.json'), board + '\n', { flag: 'wx' });
  writeFileSync(join(out, 'data.js'), dataScript(board), { flag: 'wx' });
  if (preview) return;
  mkdirSync(join(out, 'screenshots'));
  for (const name of shots) cpSync(join(home, 'screenshots', name), join(out, 'screenshots', name));
  const dossier = buildDossier(out, caps);
  if (dossier.length > 1_572_864) throw new Error('Dossier is over 1.5 MiB');
  writeFileSync(join(out, 'dossier.json'), dossier, { flag: 'wx' });
}

try {
  main();
} catch (err) {
  console.error('Launchlens: ' + (err instanceof Error ? err.message : String(err)));
  process.exitCode = 1;
}
