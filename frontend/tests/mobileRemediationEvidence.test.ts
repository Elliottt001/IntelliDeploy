import {afterAll, expect, test} from 'vitest';
import {chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {sha256} from '../scripts/mobile-remediation-contract.mjs';

const path = resolve('scripts/mobile-remediation-evidence.mjs');
const api = existsSync(path) ? await import(path) : {
  verifyEvidence: () => ({status: 'NOT_RUN'}),
  collectionPreflight: () => ({status: 'NOT_RUN'}),
  loadScenarioRegistry: () => ({scenarios: []}),
  statusExitCode: () => 2,
};
const root = realpathSync(mkdtempSync(resolve(tmpdir(), 'remediation-evidence-test-')));
afterAll(() => rmSync(root, {recursive: true, force: true}));
writeFileSync(resolve(root, 'trace.bin'), 'offline fixture bytes, not actual presentation evidence', {mode: 0o600});
const h = sha256(readFileSync(resolve(root, 'trace.bin')));
const identity = {sourceHash: h, buildSourceHash: h, packageHash: h, embeddedJsHash: h, loadedBundleHash: h,
  platform: 'android', device: 'controlled-device', appId: 'cn.elliotttzhang.intellideploy', process: 'MainActivity',
  deviceType: 'physical', buildMode: 'profile', embedded: true};
function receipt(extra: Record<string, unknown> = {}) {
  return {task: 'T0.4', kind: 'performance', scenario: 'tool-calibration', synthetic: false, identity,
    artifacts: [{path: 'trace.bin', hash: h, role: 'trace'}], rounds: [], ...extra};
}
const opts = {task: 'T0.4', kind: 'performance', baseDir: root};
test('synthetic evidence is INVALID, never real-device performance', () => {
  expect(api.verifyEvidence(receipt({synthetic: true}), opts).status).toBe('INVALID');
});
test('empty trace or absent input is NOT_RUN, not zero-cost PASS', () => {
  writeFileSync(resolve(root, 'empty.bin'), '', {mode: 0o600});
  expect(api.verifyEvidence(receipt({artifacts: [{path: 'empty.bin', hash: sha256(''), role: 'trace'}]}), opts).status).toBe('NOT_RUN');
  expect(api.verifyEvidence(null, opts).status).toBe('NOT_RUN');
});
test('emulator evidence stays simulation scope and cannot sign real-device performance', () => {
  expect(api.verifyEvidence(receipt({identity: {...identity, deviceType: 'emulator'}}), opts)).toMatchObject({status: 'NOT_RUN', scope: {performance: 'simulation'}});
});
test('same HEAD but mismatched loaded bundle is INVALID', () => {
  expect(api.verifyEvidence(receipt({identity: {...identity, loadedBundleHash: 'a'.repeat(64)}}), opts).status).toBe('INVALID');
});
test('iOS absent actual-presentation template/export is NOT_RUN with explicit condition', () => {
  const result = api.verifyEvidence(receipt({identity: {...identity, platform: 'ios'}}), opts);
  expect(result).toMatchObject({status: 'NOT_RUN', requiredConditions: expect.arrayContaining([expect.stringContaining('iOS')])});
});
test('artifact hash corruption and escaping private evidence paths are INVALID', () => {
  expect(api.verifyEvidence(receipt({artifacts: [{path: 'trace.bin', hash: 'a'.repeat(64), role: 'trace'}]}), opts).status).toBe('INVALID');
  expect(api.verifyEvidence(receipt({artifacts: [{path: '../trace.bin', hash: h, role: 'trace'}]}), opts).status).toBe('INVALID');
});
test('dimension/task mismatch cannot borrow another result', () => {
  expect(api.verifyEvidence(receipt({kind: 'visual'}), opts).status).toBe('INVALID');
  expect(api.verifyEvidence(receipt({task: 'T7.4'}), opts).status).toBe('INVALID');
});
test('unverified clocks, data loss and host RAF/capture counters cannot sign actual display', () => {
  expect(api.verifyEvidence(receipt({presentation: {source: 'requestAnimationFrame'}}), opts).status).toBe('INVALID');
  expect(api.verifyEvidence(receipt({clock: {verified: false}}), opts).status).toBe('INVALID');
  expect(api.verifyEvidence(receipt({dataLoss: 1}), opts).status).toBe('INVALID');
});
test('missing environment/package/credentials refuses collection without running commands', () => {
  expect(api.collectionPreflight({task: 'T0.4', scenario: 'tool-calibration', device: 'controlled-device', round: 1, runRoot: root})).toMatchObject({status: 'NOT_RUN', commandsExecuted: []});
});
test('unknown scenario/task or invalid round is INVALID before collection', () => {
  expect(api.collectionPreflight({task: 'T0.4', scenario: 'invented', device: 'controlled-device', round: 1, runRoot: root}).status).toBe('INVALID');
  expect(api.collectionPreflight({task: 'T0.4', scenario: 'tool-calibration', device: 'controlled-device', round: 4, runRoot: root}).status).toBe('INVALID');
});
test('status exits keep PASS0, FAIL/INVALID1, NOT_RUN/REVIEW_REQUIRED2', () => {
  expect(['PASS', 'FAIL', 'INVALID', 'NOT_RUN', 'REVIEW_REQUIRED'].map(api.statusExitCode)).toEqual([0, 1, 1, 2, 2]);
});
test('registry covers every entry alias with executable actions, source keys and platform/data/window conditions', () => {
  const aliases = 'provenance contract motion-ledger tool-calibration baseline safety navigation-click navigation-stack navigation-live navigation-capture navigation-integration auxiliary-accessibility material-circle text-header background-login ordinary-shells material-focus login-common-integration motion-control home-identity home-cards home-cloud-avatar home-backdrop home-integration store-carousel store-ranking community-rail community-feed market-rendering market-integration chat-conversation mibo-states chat-input-draft workspace-integration product-folder library-notifications font-startup image-decode design-runtime bundle-startup focus-polling resource-lifecycle native-decision native-probe full-design full-performance full-stability final-integration'.split(' ');
  const registry = api.loadScenarioRegistry();
  expect(registry.scenarios.map((s: {name: string}) => s.name).sort()).toEqual(aliases.sort());
  for (const row of registry.scenarios) {
    expect(row.actions.length).toBeGreaterThan(0);
    expect(row.platforms).toEqual(['android', 'ios']);
    expect(row.requiredConditions.length).toBeGreaterThan(0);
    expect(row.sourceKeys.length).toBeGreaterThan(0);
    expect(row.windows).toMatchObject({minimumActiveMs: 10000, idleSeparate: true});
  }
  expect(registry.errors).toEqual([]);
});
test('registry binds owning task from plans, not table display order', () => {
  expect(api.loadScenarioRegistry().scenarios).toEqual(expect.arrayContaining([
    expect.objectContaining({name: 'auxiliary-accessibility', task: 'T1.5'}),
    expect.objectContaining({name: 'navigation-integration', task: 'T1.6'}),
    expect.objectContaining({name: 'product-folder', task: 'T5.4'}),
    expect.objectContaining({name: 'library-notifications', task: 'T5.5'}),
    expect.objectContaining({name: 'workspace-integration', task: 'T5.6'}),
  ]));
});
test('CLI missing manifest writes private NOT_RUN receipt with exit2, and never overwrites', () => {
  const output = resolve(root, 'missing-result.json');
  const args = [path, 'verify', '--task', 'T0.4', '--kind', 'performance', '--input', resolve(root, 'absent.json'), '--output', output];
  expect(spawnSync(process.execPath, args).status).toBe(2);
  expect(JSON.parse(readFileSync(output, 'utf8')).status).toBe('NOT_RUN');
  expect(spawnSync(process.execPath, args).status).toBe(1);
});
test('CLI synthetic manifest writes INVALID with exit1; malformed input also gets explicit INVALID receipt', () => {
  const input = resolve(root, 'synthetic.json');
  writeFileSync(input, JSON.stringify(receipt({synthetic: true})), {mode: 0o600});
  const run = (file: string, output: string) => spawnSync(process.execPath, [path, 'verify', '--task', 'T0.4', '--kind', 'performance', '--input', file, '--output', output]);
  const output = resolve(root, 'invalid-result.json');
  expect(run(input, output).status).toBe(1);
  expect(JSON.parse(readFileSync(output, 'utf8')).status).toBe('INVALID');
  const malformed = resolve(root, 'malformed.json');
  writeFileSync(malformed, '{broken', {mode: 0o600});
  const malformedOutput = resolve(root, 'malformed-result.json');
  expect(run(malformed, malformedOutput).status).toBe(1);
  expect(existsSync(malformedOutput)).toBe(true);
  expect(JSON.parse(readFileSync(malformedOutput, 'utf8')).status).toBe('INVALID');
});
test('a nonprivate credential file is INVALID and never echoed or hashed', () => {
  const secretPath = resolve(root, 'credentials.json');
  writeFileSync(secretPath, JSON.stringify({password: 'private-test-secret'}), {mode: 0o600});
  chmodSync(secretPath, 0o644);
  const result = api.collectionPreflight({task: 'T0.4', scenario: 'tool-calibration', device: 'controlled-device', round: 1, runRoot: root});
  expect(result.status).toBe('INVALID');
  expect(JSON.stringify(result)).not.toContain('private-test-secret');
  expect(result.evidenceHashes).not.toEqual(expect.arrayContaining([expect.objectContaining({role: 'credentials.json'})]));
});
test('unapproved or short activity is not accepted even when summary says PASS', () => {
  const rounds = [1, 2, 3].map(round => ({round, activeSegments: [{startMs: 0, endMs: 9999, origin: 'native-input', inputEvidenceHash: h}]}));
  expect(api.verifyEvidence(receipt({rounds, status: 'PASS'}), opts)).toMatchObject({status: 'NOT_RUN', reason: expect.stringContaining('ten seconds')});
});
test('a trace cannot substitute original screenshots, motion recording or real API function receipts', () => {
  for (const kind of ['visual', 'motion', 'function']) {
    expect(api.verifyEvidence(receipt({kind}), {...opts, kind})).toMatchObject({status: 'NOT_RUN', reason: expect.stringContaining('dimension artifacts')});
  }
});
test('production or unknown target and wrong device are rejected even with every input file present', () => {
  const controlled = realpathSync(mkdtempSync(resolve(root, 'controlled-')));
  const save = (path: string, value: unknown) => writeFileSync(resolve(controlled, path), JSON.stringify(value), {mode: 0o600});
  mkdirSync(resolve(controlled, 'T0.2'), {mode: 0o700});
  mkdirSync(resolve(controlled, 'T0.3'), {mode: 0o700});
  save('source-manifest.json', {}); save('package-manifest.json', {}); save('credentials.json', {username: 'test', password: 'private-test-secret'});
  save('T0.2/contract-check.json', {}); save('T0.3/motion-ledger.json', {});
  const args = {task: 'T0.4', scenario: 'tool-calibration', device: 'controlled-device', round: 1, runRoot: controlled};
  for (const environment of ['production', 'unknown']) {
    save('approved-environment.json', {status: 'APPROVED', approvedBy: 'test', approvedAt: '2026-11-21', environment});
    expect(api.collectionPreflight(args)).toMatchObject({status: 'INVALID', commandsExecuted: []});
  }
  save('approved-environment.json', {status: 'APPROVED', approvedBy: 'test', approvedAt: '2026-11-21', environment: 'local', target: 'http://127.0.0.1:8000', targetApprovalHash: h, allowedScenarios: ['tool-calibration'], serial: 'other-device', platform: 'android'});
  expect(api.collectionPreflight(args)).toMatchObject({status: 'INVALID', reason: expect.stringContaining('device'), commandsExecuted: []});
});
