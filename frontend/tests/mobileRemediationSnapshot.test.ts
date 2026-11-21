import {afterEach, describe, expect, test} from 'vitest';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtempSync, mkdirSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {snapshot} from '../scripts/mobile-remediation-snapshot.mjs';

const temporary: string[] = [];
const digest = (bytes: string | Buffer) => createHash('sha256').update(bytes).digest('hex');
function fixture() {
  const repoRoot = realpathSync(mkdtempSync(join(tmpdir(), 'mobile-provenance-test-')));
  temporary.push(repoRoot);
  const put = (path: string, content: string) => {
    mkdirSync(dirname(join(repoRoot, path)), {recursive: true});
    writeFileSync(join(repoRoot, path), content);
  };
  const git = (...args: string[]) => execFileSync('git', args, {cwd: repoRoot, encoding: 'utf8'}).trim();
  git('init', '-q');
  put('.gitignore', 'frontend/ios/\nfrontend/assets/fonts/private.ttf\n');
  put('package.json', '{}');
  put('package-lock.json', '{"lockfileVersion":3}');
  put('frontend/app/index.tsx', 'original');
  put('frontend/native/IOSViewScreenshotService.mm', 'ios patch');
  put('frontend/plugins/withIntelliDeployIOS.js', 'native patch consumer');
  git('add', '.');
  git('-c', 'user.name=Local Test', '-c', 'user.email=test@example.invalid', 'commit', '-qm', 'fixture');
  put('frontend/native/android/ViewScreenshotService.java', 'android patch');
  put('frontend/ios/App/SceneDelegate.swift', 'scene patch');
  put('frontend/assets/fonts/private.ttf', 'private font bytes');
  put('design/original/IntelliDeploy.fig', 'fig bytes');
  put('design/design-data/document.kiwi.json', 'kiwi bytes');
  const options = {repoRoot, designRoot: join(repoRoot, 'design')};
  return {repoRoot, put, git, options};
}
afterEach(() => temporary.splice(0).forEach(path => rmSync(path, {recursive: true, force: true})));

describe('mobile remediation provenance', () => {
  test('same HEAD with different tracked or untracked WIP changes byte identity', () => {
    const f = fixture();
    const before = snapshot('mobile-remediation-v1', undefined, f.options);
    f.put('frontend/app/index.tsx', 'modified WIP');
    const changed = snapshot('mobile-remediation-v1', undefined, f.options);
    expect(changed.sourceHash).not.toBe(before.sourceHash);
    expect(changed.head).toBe(f.git('rev-parse', 'HEAD'));
    expect(changed.head).toBe(before.head);
    f.put('frontend/components/NewCard.tsx', 'untracked source');
    expect(snapshot('mobile-remediation-v1', undefined, f.options).sourceHash).not.toBe(changed.sourceHash);
  });

  test('cache and derived output changes do not enter source identity', () => {
    const f = fixture();
    const before = snapshot('mobile-remediation-v1', undefined, f.options);
    expect(before.sourceHash).toEqual(expect.stringMatching(/^[a-f0-9]{64}$/));
    for (const path of ['frontend/.native-baseline-derived/cache', 'frontend/dist-native-render-performance/bundle.js',
      'frontend/node_modules/dependency/index.js', 'frontend/ios/build/generated/output.swift', 'ios/build/generated/autolinking.json']) {
      f.put(path, 'cache');
    }
    const after = snapshot('mobile-remediation-v1', undefined, f.options);
    expect(after.sourceHash).toBe(before.sourceHash);
    expect(after.files.some((file: {path: string}) => file.path.includes('build/'))).toBe(false);
    expect(after.wip.some((file: {path: string}) => file.path.includes('build/'))).toBe(false);
  });

  test('hashes ignored resources and native project inputs but rejects a scope omitting native patches', () => {
    const f = fixture();
    const result = snapshot('mobile-remediation-v1', undefined, f.options);
    expect(result.files).toEqual(expect.arrayContaining([
      expect.objectContaining({path: 'frontend/native/android/ViewScreenshotService.java', hash: digest('android patch')}),
      expect.objectContaining({path: 'frontend/ios/App/SceneDelegate.swift', hash: digest('scene patch')}),
      expect.objectContaining({path: 'frontend/assets/fonts/private.ttf', hash: digest('private font bytes')}),
      expect.objectContaining({path: 'package-lock.json', hash: digest('{"lockfileVersion":3}')}),
    ]));
    expect(snapshot('mobile-remediation-v1', ['frontend/app'], f.options).status).toBe('INVALID');
    expect(result.wip).toEqual(expect.arrayContaining([
      expect.objectContaining({path: 'frontend/native/android/ViewScreenshotService.java', owner: 'EXISTING_WIP_UNASSIGNED'}),
    ]));
  });

  test('recomputes design bytes, sorts unique paths and does not substitute HEAD for a missing package', () => {
    const f = fixture();
    const result = snapshot('mobile-remediation-v1', undefined, f.options);
    expect(result.artifactHash).toBeNull();
    expect(result.status).toBe('NOT_RUN');
    expect(result.artifactStatus).toBe('NOT_RUN');
    expect(result.sourceStatus).toBe('PASS');
    expect(result.designHashes).toEqual({fig: digest('fig bytes'), kiwi: digest('kiwi bytes')});
    const paths = result.files.map((file: {path: string}) => file.path);
    expect(paths).toEqual([...new Set(paths)].sort());
    expect(result.sourceHash).toBe(digest(JSON.stringify({scopeVersion: 'mobile-remediation-v1',
      roots: result.roots, files: result.files.map(({path, hash, mode}: {path: string; hash: string; mode: string}) => ({path, hash, mode}))})));
  });

  test('missing design or tracked input cannot silently certify complete input', () => {
    const f = fixture();
    rmSync(join(f.repoRoot, 'design/original/IntelliDeploy.fig'));
    expect(snapshot('mobile-remediation-v1', undefined, f.options).sourceStatus).toBe('NOT_RUN');
    f.git('update-index', '--skip-worktree', 'frontend/app/index.tsx');
    rmSync(join(f.repoRoot, 'frontend/app/index.tsx'));
    expect(snapshot('mobile-remediation-v1', undefined, f.options).status).toBe('INVALID');
  });

  test('does not follow symlinks into unidentified input outside the approved roots', () => {
    const f = fixture();
    symlinkSync(join(f.repoRoot, 'design'), join(f.repoRoot, 'frontend/app/external'));
    expect(snapshot('mobile-remediation-v1', undefined, f.options).status).toBe('INVALID');
  });

  test('an empty approved input collection is invalid even when design bytes and HEAD exist', () => {
    const f = fixture();
    f.git('rm', '--cached', '-r', 'frontend', 'package.json', 'package-lock.json');
    rmSync(join(f.repoRoot, 'frontend'), {recursive: true});
    rmSync(join(f.repoRoot, 'package.json'));
    rmSync(join(f.repoRoot, 'package-lock.json'));
    expect(snapshot('mobile-remediation-v1', undefined, f.options).sourceStatus).toBe('INVALID');
  });

  test('CLI writes private non-overwriting receipt and returns missing-package exit 2', () => {
    const f = fixture();
    const output = join(f.repoRoot, 'private/T0.1/source-manifest.json');
    const script = resolve('scripts/mobile-remediation-snapshot.mjs');
    let code = 0;
    try { execFileSync(process.execPath, [script, '--repo-root', f.repoRoot, '--design-root', f.options.designRoot, '--output', output]); }
    catch (error) { code = (error as {status: number}).status; }
    expect(code).toBe(2);
    const receipt = JSON.parse(readFileSync(output, 'utf8'));
    expect(receipt.sourceStatus).toBe('PASS');
    expect(receipt.artifactHash).toBeNull();
    expect(statSync(output).mode & 0o777).toBe(0o600);
    expect(statSync(dirname(output)).mode & 0o777).toBe(0o700);
    expect(() => execFileSync(process.execPath, [script, '--repo-root', f.repoRoot, '--design-root', f.options.designRoot, '--output', output], {stdio: 'pipe'})).toThrow();
    expect(JSON.parse(readFileSync(output, 'utf8'))).toEqual(receipt);
  });

  test('CLI refuses a nonprivate existing output directory instead of exposing the receipt', () => {
    const f = fixture();
    const output = join(f.repoRoot, 'public/receipt.json');
    mkdirSync(dirname(output), {mode: 0o755});
    let code = 0;
    try { execFileSync(process.execPath, [resolve('scripts/mobile-remediation-snapshot.mjs'), '--repo-root', f.repoRoot,
      '--design-root', f.options.designRoot, '--output', output], {stdio: 'pipe'}); }
    catch (error) { code = (error as {status: number}).status; }
    expect(code).toBe(1);
    expect(() => readFileSync(output)).toThrow();
  });
});
