import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {dirname, isAbsolute, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const DESIGN_ROOT = '/Users/bytedance/Downloads/IntelliDeploy-design-2026-11-10-2221';
const SCOPE_VERSION = 'mobile-remediation-v1';
const ROOTS = [
  'frontend', 'packages/api-client', 'ios', 'android', 'patches',
  'package.json', 'package-lock.json', 'npm-shrinkwrap.json', 'pnpm-lock.yaml', 'yarn.lock',
  '.npmrc', '.yarnrc.yml', 'babel.config.js', 'metro.config.js',
];
const EXCLUDED = /^(?:node_modules|Pods|build|DerivedData|derived|dist(?:-.*)?|coverage|artifacts|test-results|playwright-report|\.git|\.expo|\.cache|\.next|\.gradle|\.cxx|\..*derived|\.native-scene-probe)$/;
const EXCLUDED_FILE = /^(?:\.DS_Store|.*\.(?:log|tsbuildinfo|apk|ipa|aab|xcarchive)|local\.properties)$/;
const TASK_FILES = new Set(['frontend/scripts/mobile-remediation-snapshot.mjs', 'frontend/tests/mobileRemediationSnapshot.test.ts']);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const inRoots = (path, roots) => roots.some(root => path === root || path.startsWith(`${root}/`));
const excluded = path => path.split('/').some(part => EXCLUDED.test(part)) || EXCLUDED_FILE.test(path.split('/').at(-1));
const sorted = values => [...new Set(values)].sort();

function git(repoRoot, args) {
  return execFileSync('git', args, {cwd: repoRoot, maxBuffer: 64 * 1024 * 1024, encoding: 'utf8'});
}

function enumerate(repoRoot) {
  const paths = new Set(git(repoRoot, ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', ...ROOTS]).split('\0').filter(Boolean));
  // Ignored fonts and generated native project sources can still enter the installed package.
  function walk(path) {
    if (excluded(path)) return;
    const absolute = join(repoRoot, path);
    if (!existsSync(absolute)) return;
    const stat = lstatSync(absolute);
    if (stat.isDirectory() && !stat.isSymbolicLink()) {
      for (const child of readdirSync(absolute)) walk(`${path}/${child}`);
    } else paths.add(path);
  }
  for (const root of ['frontend/assets', 'frontend/native', 'frontend/ios', 'frontend/android', 'ios', 'android', 'patches']) walk(root);
  return sorted([...paths].filter(path => !excluded(path)));
}

function readInputs(repoRoot, paths) {
  const invalid = [];
  const files = [];
  for (const path of paths) {
    try {
      const absolute = join(repoRoot, path);
      const stat = lstatSync(absolute);
      if (!stat.isFile() || stat.isSymbolicLink()) { invalid.push(path); continue; }
      const bytes = readFileSync(absolute);
      files.push({path, hash: hash(bytes), mode: stat.mode & 0o111 ? '100755' : '100644', bytes: bytes.length});
    } catch { invalid.push(path); }
  }
  return {files, invalid};
}

function wipInventory(repoRoot, files) {
  const rows = git(repoRoot, ['status', '--porcelain=v1', '-z', '--untracked-files=all']).split('\0');
  const wip = [];
  const excludedWip = new Map();
  const byPath = new Map(files.map(file => [file.path, file]));
  for (let i = 0; i < rows.length; i++) {
    if (!rows[i]) continue;
    const status = rows[i].slice(0, 2);
    const path = rows[i].slice(3);
    const previousPath = /[RC]/.test(status) ? rows[++i] : undefined;
    if (excluded(path)) {
      const parts = path.split('/');
      const index = parts.findIndex(part => EXCLUDED.test(part));
      const root = parts.slice(0, index >= 0 ? index + 1 : -1).join('/');
      excludedWip.set(root, (excludedWip.get(root) ?? 0) + 1);
      continue;
    }
    wip.push({path, status, ...(previousPath ? {previousPath} : {}), hash: byPath.get(path)?.hash ?? null,
      scope: byPath.has(path) ? 'SOURCE_INPUT' : 'OUTSIDE_SOURCE_OR_DERIVED',
      owner: TASK_FILES.has(path) ? 'T0.1' : 'EXISTING_WIP_UNASSIGNED'});
  }
  const known = new Set(wip.map(row => row.path));
  const tracked = new Set(git(repoRoot, ['ls-files', '-z']).split('\0'));
  for (const file of files) {
    if (!tracked.has(file.path) && !known.has(file.path)) wip.push({path: file.path, status: '!!', hash: file.hash,
      scope: 'IGNORED_BUILD_INPUT', owner: 'EXISTING_WIP_UNASSIGNED'});
  }
  return {wip: wip.sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0),
    excludedWip: [...excludedWip].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([root, count]) => ({root, count, scope: 'DERIVED_NOT_SOURCE'}))};
}

export function snapshot(scopeVersion = SCOPE_VERSION, roots = ROOTS, options = {}) {
  const repoRoot = resolve(options.repoRoot ?? REPO_ROOT);
  const designRoot = resolve(options.designRoot ?? DESIGN_ROOT);
  const selectedRoots = sorted(roots);
  if (selectedRoots.some(root => isAbsolute(root) || root.split('/').includes('..') || !inRoots(root, ROOTS))) {
    throw new Error('Roots must remain inside the declared mobile input scope');
  }
  const head = git(repoRoot, ['rev-parse', 'HEAD']).trim();
  const paths = enumerate(repoRoot);
  const omittedPaths = paths.filter(path => !inRoots(path, selectedRoots));
  const {files, invalid} = readInputs(repoRoot, paths.filter(path => inRoots(path, selectedRoots)));
  const inputInvalid = [...invalid];
  const designPaths = {fig: 'original/IntelliDeploy.fig', kiwi: 'design-data/document.kiwi.json'};
  const designHashes = {};
  const missingDesign = [];
  for (const [key, path] of Object.entries(designPaths)) {
    const absolute = join(designRoot, path);
    if (!existsSync(absolute)) { designHashes[key] = null; missingDesign.push(key); continue; }
    const stat = lstatSync(absolute);
    if (!stat.isFile() || stat.isSymbolicLink()) { invalid.push(`design:${key}`); designHashes[key] = null; continue; }
    designHashes[key] = hash(readFileSync(absolute));
  }
  const pluginPath = join(repoRoot, 'frontend/plugins/withIntelliDeployIOS.js');
  if (existsSync(pluginPath)) {
    const plugin = readFileSync(pluginPath, 'utf8');
    if (plugin.includes('IOSViewScreenshotService.mm') && !paths.includes('frontend/native/IOSViewScreenshotService.mm')) invalid.push('frontend/native/IOSViewScreenshotService.mm');
    if (plugin.includes('../native/android') && !paths.some(path => path.startsWith('frontend/native/android/') && path.endsWith('/ViewScreenshotService.java'))) invalid.push('frontend/native/android/**/ViewScreenshotService.java');
  }
  const identity = {scopeVersion, roots: selectedRoots, files: files.map(({path, hash, mode}) => ({path, hash, mode}))};
  const sourceHash = hash(JSON.stringify(identity));
  const {wip, excludedWip} = wipInventory(repoRoot, files);
  const dirtyDiffHashes = {
    unstaged: hash(git(repoRoot, ['diff', '--no-ext-diff', '--no-textconv', '--binary'])),
    staged: hash(git(repoRoot, ['diff', '--cached', '--no-ext-diff', '--no-textconv', '--binary'])),
  };
  // Re-read bytes and enumeration before certifying: a concurrently edited WIP is not a baseline.
  const second = readInputs(repoRoot, paths.filter(path => inRoots(path, selectedRoots)));
  const changedDuringRead = JSON.stringify(second) !== JSON.stringify({files, invalid: inputInvalid})
    || JSON.stringify(paths) !== JSON.stringify(enumerate(repoRoot)) || head !== git(repoRoot, ['rev-parse', 'HEAD']).trim();
  for (const [key, path] of Object.entries(designPaths)) {
    try {
      const absolute = join(designRoot, path);
      if (designHashes[key] === null) {
        if (missingDesign.includes(key) && existsSync(absolute)) invalid.push(`design:${key}:changed`);
      } else if (hash(readFileSync(absolute)) !== designHashes[key]) invalid.push(`design:${key}:changed`);
    } catch { invalid.push(`design:${key}:changed`); }
  }
  const sourceStatus = !files.length || scopeVersion !== SCOPE_VERSION || omittedPaths.length || invalid.length || changedDuringRead ? 'INVALID' : missingDesign.length ? 'NOT_RUN' : 'PASS';
  return {scopeVersion, roots: selectedRoots, head, branch: git(repoRoot, ['branch', '--show-current']).trim(),
    sourceHash, files, designHashes, designRoot, wip, excludedWip, dirtyDiffHashes, sourceStatus,
    omittedPaths, invalidPaths: sorted(invalid), changedDuringRead,
    artifactHash: null, artifactStatus: 'NOT_RUN',
    artifacts: {apkHash: null, ipaHash: null, embeddedJsHash: null, loadedBundleHash: null, buildSourceHash: null},
    status: sourceStatus === 'INVALID' ? 'INVALID' : 'NOT_RUN',
    requiredConditions: [...missingDesign.map(key => `Provide read-only design ${key}`), 'Controlled package + embedded JS + loaded bundle identity (no build authorized)'],
    environment: 'LOCAL_READ_ONLY_NO_APP_API_DEVICE_DATABASE_BUILD', release_ready: false};
}

function main() {
  const args = process.argv.slice(2);
  const options = {};
  for (let i = 0; i < args.length; i += 2) {
    if (!['--output', '--repo-root', '--design-root'].includes(args[i]) || !args[i + 1]) throw new Error('Usage: --output ABS_PATH [--repo-root ABS_PATH] [--design-root ABS_PATH]');
    options[args[i].slice(2)] = args[i + 1];
  }
  if (!options.output || !isAbsolute(options.output)) throw new Error('Output must be a private absolute path');
  for (let path = dirname(options.output); path !== dirname(path); path = dirname(path)) {
    if (existsSync(path) && lstatSync(path).isSymbolicLink()) throw new Error('Output directory must not be a symlink');
  }
  if (existsSync(dirname(options.output)) && (lstatSync(dirname(options.output)).mode & 0o077)) throw new Error('Existing output directory must be private');
  const result = snapshot(SCOPE_VERSION, ROOTS, {repoRoot: options['repo-root'], designRoot: options['design-root']});
  mkdirSync(dirname(options.output), {recursive: true, mode: 0o700});
  writeFileSync(options.output, `${JSON.stringify(result, null, 2)}\n`, {flag: 'wx', mode: 0o600});
  console.log(JSON.stringify({status: result.status, sourceStatus: result.sourceStatus, sourceHash: result.sourceHash, files: result.files.length, artifactHash: null}));
  process.exitCode = result.status === 'INVALID' ? 1 : 2;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(); } catch { console.error('Snapshot failed; no existing receipt was replaced. Check declared inputs/output.'); process.exitCode = 1; }
}
