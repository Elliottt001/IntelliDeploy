import {afterAll, expect, test} from 'vitest';
import {chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {acceptanceContract, sha256} from '../scripts/mobile-remediation-contract.mjs';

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
test.each([['user-android', 'android'], ['midrange-android', 'android'], ['older-iphone', 'ios']])(
  'T7.4 requires independently scoped complete input on %s', (device, platform) => {
    const scenario = api.loadScenarioRegistry().scenarios.find((row: {name: string}) => row.name === 'full-performance');
    for (const round of [1, 2, 3]) {
      expect(api.compileScenarioInput({scenario, appId: identity.appId, platform, device, round, runRoot: root}))
        .toMatchObject({status: 'NOT_RUN', commands: [], flow: null});
    }
  },
);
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

const analyze = (input: Record<string, unknown>) => api.analyzePresentation?.(input) ?? {status: 'NOT_RUN'};
const rawFrames = () => Array.from({length: 601}, (_, i) => ({display_frame_token: i + 1, presented_ns: Math.round(i * 1e9 / 60), deadline_ns: Math.round(i * 1e9 / 60)}));
const numericInput = () => ({source: 'android-frame-timeline', platform: 'android', rows: rawFrames(), refreshHz: 60,
  clockVerified: true, dataLossStats: [], traceHash: h, activeSegments: [{startMs: 0, endMs: 10000}],
  inputRows: [{injected_ns: 1000000000, first_visual_ns: 1050000000}]});
test('raw adapter uses actual display tokens once, with independent input timing and no runtime PASS', () => {
  const result = analyze({...numericInput(), rows: [...rawFrames(), rawFrames()[0]]});
  expect(result).toMatchObject({status: 'READY_FOR_VERIFICATION', samples: 601, metrics: {fps: 60, maxMs: expect.any(Number), inputP95Ms: 50, inputMaxMs: 50, missedDeadlineRatio: 0}});
  expect(result.status).not.toBe('PASS');
});
test('the adapter separates idle intervals and catches a real active hitch without averaging rounds', () => {
  const rows = rawFrames().map((r, i) => ({...r, presented_ns: r.presented_ns + (i >= 300 ? 120000000 : 0)}));
  const result = analyze({...numericInput(), rows, activeSegments: [{startMs: 0, endMs: 10120}]});
  expect(result.metrics).toBeDefined();
  expect(result.metrics.maxMs).toBeGreaterThan(100);
  expect(analyze({...numericInput(), activeSegments: [{startMs: 0, endMs: 9999}]}).status).toBe('NOT_RUN');
});
test('conflicting display timestamps, data loss and unknown iOS presentation source are refused', () => {
  expect(analyze({...numericInput(), rows: [...rawFrames(), {...rawFrames()[0], presented_ns: 1}]}).status).toBe('INVALID');
  expect(analyze({...numericInput(), dataLossStats: [{name: 'lost', value: 1}]}).status).toBe('INVALID');
  expect(analyze({...numericInput(), platform: 'ios', source: 'CADisplayLink'}).status).toBe('INVALID');
});
test('Android processor invocation joins actual SurfaceFlinger presentation for the approved exact target layer', () => {
  const plan = api.androidProcessorPlan?.({processor: '/private/tmp/approved-processor.py', trace: '/private/tmp/trace.pftrace', appId: identity.appId, layerName: 'TX - cn.elliotttzhang.intellideploy/MainActivity#1'}) ?? {queries: []};
  expect(plan.queries.length).toBeGreaterThan(0);
  expect(plan.queries[0].sql).toContain('d.ts+d.dur AS presented_ns');
  expect(plan.queries[0].sql).toContain('d.surface_frame_token IS NULL');
  expect(plan.queries[0].sql).toContain("a.layer_name='TX - cn.elliotttzhang.intellideploy/MainActivity#1'");
  expect(plan.queries.some((q: {sql: string}) => q.sql.includes("severity='data_loss'"))).toBe(true);
  expect(plan.queries.some((q: {sql: string}) => q.sql.includes('clock_snapshot'))).toBe(true);
});
test('registered actions compile to a private Maestro document without start/build/install/unknown API commands', () => {
  const scenario = api.loadScenarioRegistry().scenarios.find((row: {name: string}) => row.name === 'home-cards');
  const result = api.compileScenarioInput?.({scenario, appId: identity.appId, platform: 'android'}) ?? {commands: []};
  expect(result.commands.length).toBeGreaterThan(0);
  expect(result.commands[0].repeat.times).toBe(3);
  expect(result.commands[0].repeat.commands[0]).toEqual({tapOn: {id: 'home-card-store'}});
  expect(result.flowHash).toBe(sha256(result.flow));
  expect(JSON.stringify(result.commands)).not.toMatch(/launchApp|clearState|stopApp|install|http:/);
});
test('tool-only and unregistered source-ID actions cannot generate product input', () => {
  const tool = api.loadScenarioRegistry().scenarios.find((row: {name: string}) => row.name === 'tool-calibration');
  expect(api.compileScenarioInput?.({scenario: tool, appId: identity.appId, platform: 'android'})?.status).toBe('NOT_RUN');
  const home = api.loadScenarioRegistry().scenarios.find((row: {name: string}) => row.name === 'home-cards');
  expect(api.compileScenarioInput?.({scenario: {...home, actions: [{kind: 'tapOn', id: 'invented', source: 'features/home/MobileHome.tsx'}]}, appId: identity.appId, platform: 'android'})?.status).toBe('INVALID');
});
test('collection gate remains closed without calibrated tools and cannot be bypassed by a runner override', async () => {
  const controlled = realpathSync(mkdtempSync(resolve(root, 'no-calibration-')));
  const result = await api.collectEvidence?.({task: 'T0.4', scenario: 'tool-calibration', device: 'controlled-device', round: 1, runRoot: controlled});
  expect(result).toMatchObject({status: 'NOT_RUN', commandsExecuted: [], dimensions: {function: 'NOT_RUN', visual: 'NOT_RUN', motion: 'NOT_RUN', performance: 'NOT_RUN', stability: 'NOT_RUN'}});
});
test('Android capture plan binds serial and temporary trace, preserves input flow and never builds or installs', () => {
  const plan = api.capturePlan?.({platform: 'android', device: 'controlled-device', process: '123', appId: identity.appId,
    durationMs: 30000, runDirectory: root, traceId: 'unit-scope', tools: {adb: '/private/tmp/adb', processor: '/private/tmp/processor.py', maestro: '/private/tmp/maestro'}});
  expect(plan).toMatchObject({status: 'PLANNED_NOT_RUN', remoteTrace: '/data/local/tmp/intellideploy-remediation-unit-scope.pftrace'});
  expect(plan.steps.find((step: {role: string}) => step.role === 'trace-start').args).toEqual(['-s', 'controlled-device', 'shell', 'perfetto', '--background-wait', '--txt', '-c', '-', '-o', '/data/local/tmp/intellideploy-remediation-unit-scope.pftrace']);
  expect(JSON.stringify(plan.steps)).not.toMatch(/assemble|install|launch|http:/);
});
test('the installed app actual API target must match approval before any input can run', () => {
  const env = {serial: 'controlled-device', appId: identity.appId, platform: 'android', process: '123', environment: 'local', target: 'http://127.0.0.1:8000'};
  const pkg = {...identity, device: 'controlled-device'};
  const probe = {...identity, process: '123', device: 'controlled-device', synthetic: false, environment: 'local', apiTarget: env.target};
  const validate = (p: unknown) => api.validateInstalledProbe?.(p, env, pkg) ?? {status: 'NOT_RUN'};
  expect(validate({...probe, apiTarget: 'https://production.example.invalid'}).status).toBe('INVALID');
  expect(validate({...probe, synthetic: true}).status).toBe('INVALID');
  expect(validate({...probe, loadedBundleHash: 'a'.repeat(64)}).status).toBe('INVALID');
  expect(validate(probe).status).toBe('VALIDATED_IDENTITY');
});
test('global APPROVED labels cannot replace full contract and per-tuple approval evidence', () => {
  const contract = acceptanceContract();
  const ledger = {status: 'APPROVED', contractHash: contract.contractHash, sourceStatus: 'PASS', rows: contract.requiredMotions.map((sourceKey: string) => ({sourceKey}))};
  const review = (l: unknown) => api.reviewCollectionPrerequisites?.({status: 'APPROVED', contractHash: contract.contractHash}, l) ?? {status: 'NOT_RUN'};
  expect(review(ledger).status).toBe('REVIEW_REQUIRED');
  expect(review({...ledger, rows: [...ledger.rows.slice(1), ledger.rows[1]]}).status).toBe('INVALID');
});
test('processor CSV parser rejects missing display deadline schema rather than inventing frame metrics', () => {
  const parse = (csv: string) => api.parseFrameTimelineCsv?.(csv) ?? {status: 'NOT_RUN', rows: []};
  expect(parse('"display_frame_token","presented_ns","deadline_ns"\n1,16666667,16666667\n2,33333334,33333334\n')).toEqual({status: 'DECODED', rows: [{display_frame_token: 1, presented_ns: 16666667, deadline_ns: 16666667}, {display_frame_token: 2, presented_ns: 33333334, deadline_ns: 33333334}]});
  expect(parse('"fps"\n60\n').status).toBe('INVALID');
  expect(parse('"display_frame_token","presented_ns","deadline_ns"\n').status).toBe('NOT_RUN');
});
test('native activity may not cite a missing artifact or borrow the trace hash as input proof', () => {
  const rounds = [1, 2, 3].map(round => ({round, activeSegments: [{startMs: 0, endMs: 10000, origin: 'native-input', inputEvidenceHash: h}]}));
  expect(api.verifyEvidence(receipt({rounds, contractHash: acceptanceContract().contractHash}), opts).status).toBe('INVALID');
});
test('an action whitelist cannot authorize arbitrary repeat counts', () => {
  const home = api.loadScenarioRegistry().scenarios.find((row: {name: string}) => row.name === 'home-cards');
  expect(api.compileScenarioInput({scenario: {...home, repeat: 1000000}, appId: identity.appId, platform: 'android'}).status).toBe('INVALID');
});
test('incomplete composite input cannot be replaced by atomic actions', () => {
  const home = api.loadScenarioRegistry().scenarios.find((row: {name: string}) => row.name === 'home-cards');
  expect(api.compileScenarioInput({scenario: {...home, completeInputRequired: true}, appId: identity.appId, platform: 'android'})).toMatchObject({status: 'NOT_RUN', commands: [], flow: null});
});

function completeInputFixture(commands: Record<string, unknown>[] = [{assertVisible: {id: 'home-card-store'}}, {back: null}]) {
  const directory = realpathSync(mkdtempSync(resolve(root, 'complete-input-')));
  const scenario = api.loadScenarioRegistry().scenarios.find((row: {name: string}) => row.name === 'navigation-integration');
  const flow = `appId: "cn.elliotttzhang.intellideploy"\nname: "Offline input consumer fixture"\n---\n${commands.map(command => `- ${JSON.stringify(command)}`).join('\n')}\n`;
  writeFileSync(resolve(directory, 'complete.yaml'), flow, {mode: 0o600});
  const approval = {status: 'APPROVED', contractHash: acceptanceContract().contractHash,
    scope: 'input:T1.6:navigation-integration:controlled-device:round-1', reviewer: 'offline-fixture-not-human-acceptance', at: '2026-11-23', evidenceHash: h,
    path: 'complete.yaml', flowHash: sha256(flow), registryHash: sha256(JSON.stringify(scenario)), sourceHash: h,
    task: 'T1.6', scenario: 'navigation-integration', device: identity.device, round: 1, platform: 'android', appId: identity.appId};
  return {scenario, runRoot: directory, appId: identity.appId, platform: 'android', device: identity.device, round: 1, sourceHash: h, completeInput: approval, flow};
}
test('hash-approved complete input preserves the full command sequence instead of returning null or atomic substitutes', () => {
  const fixture = completeInputFixture();
  const result = api.compileScenarioInput(fixture);
  expect(result).toMatchObject({status: 'VALIDATED_INPUT', flow: fixture.flow, flowHash: fixture.completeInput.flowHash,
    commands: [{assertVisible: {id: 'home-card-store'}}, {back: null}]});
  expect(result.status).not.toBe('PASS');
});
test('complete input approval cannot be reused across round, device, source, platform, app or registry revision', () => {
  const fixture = completeInputFixture();
  for (const change of [{round: 2}, {device: 'other-device'}, {sourceHash: 'a'.repeat(64)}, {platform: 'ios'}, {appId: 'other.app'}]) {
    expect(api.compileScenarioInput({...fixture, ...change})).toMatchObject({status: 'REVIEW_REQUIRED', flow: null, commands: []});
  }
  expect(api.compileScenarioInput({...fixture, completeInput: {...fixture.completeInput, registryHash: 'a'.repeat(64)}})).toMatchObject({status: 'REVIEW_REQUIRED', flow: null});
  expect(api.compileScenarioInput({...fixture, completeInput: {...fixture.completeInput, reviewer: ''}})).toMatchObject({status: 'REVIEW_REQUIRED', flow: null});
});
test('missing, changed, nonprivate and symlinked complete flows never produce executable input or leak content', () => {
  const fixture = completeInputFixture();
  expect(api.compileScenarioInput({...fixture, completeInput: {...fixture.completeInput, path: 'absent.yaml'}})).toMatchObject({status: 'NOT_RUN', flow: null});
  for (const path of ['../complete.yaml', '/private/tmp/complete.yaml']) {
    expect(api.compileScenarioInput({...fixture, completeInput: {...fixture.completeInput, path}})).toMatchObject({status: 'INVALID', flow: null});
  }
  symlinkSync(resolve(fixture.runRoot, 'complete.yaml'), resolve(fixture.runRoot, 'linked.yaml'));
  expect(api.compileScenarioInput({...fixture, completeInput: {...fixture.completeInput, path: 'linked.yaml'}})).toMatchObject({status: 'INVALID', flow: null});
  chmodSync(resolve(fixture.runRoot, 'complete.yaml'), 0o644);
  expect(api.compileScenarioInput(fixture)).toMatchObject({status: 'INVALID', flow: null});
  chmodSync(resolve(fixture.runRoot, 'complete.yaml'), 0o600);
  writeFileSync(resolve(fixture.runRoot, 'complete.yaml'), 'private-content-must-not-leak');
  const result = api.compileScenarioInput(fixture);
  expect(result).toMatchObject({status: 'INVALID', flow: null});
  expect(JSON.stringify(result)).not.toContain('private-content-must-not-leak');
});
test('complete flow validation blocks scripts, external children, runtime interpolation, lifecycle changes and network links', () => {
  for (const command of [
    {runFlow: {file: '${MOBILE_NAVIGATION_COLD_FLOW}'}}, {runFlow: {file: 'unbound-child.yaml'}},
    {runScript: 'script.js'}, {evalScript: '${console.log(1)}'}, {assertTrue: '${true}'},
    {launchApp: {clearState: true}}, {stopApp: null}, {clearState: null}, {openLink: 'https://production.example.invalid'},
    {tapOn: {id: '${UNKNOWN_ID}'}}, {repeat: {times: 1000000, commands: [{back: null}]}},
  ]) {
    expect(api.compileScenarioInput(completeInputFixture([command]))).toMatchObject({status: 'INVALID', flow: null, commands: []});
  }
});
test('complete input accepts bounded inline navigation and private runner credential placeholders without scripts', () => {
  const commands = [{repeat: {times: 2, commands: [{runFlow: {commands: [{back: null}, {hideKeyboard: null}]}}]}},
    {inputText: '${MAESTRO_USERNAME}'}, {openLink: 'intellideploy://settings'}];
  expect(api.compileScenarioInput(completeInputFixture(commands))).toMatchObject({status: 'VALIDATED_INPUT', commands});
});
test('malformed or unresolved complete Maestro headers and empty commands are rejected even with matching hash', () => {
  for (const flow of ['appId: "other.app"\n---\n- {"back":null}\n',
    'appId: ${MAESTRO_APP_ID}\n---\n- {"back":null}\n', 'appId: "cn.elliotttzhang.intellideploy"\n---\n',
    'appId: "cn.elliotttzhang.intellideploy"\n---\n- {broken}\n']) {
    const fixture = completeInputFixture();
    writeFileSync(resolve(fixture.runRoot, 'complete.yaml'), flow);
    expect(api.compileScenarioInput({...fixture, completeInput: {...fixture.completeInput, flowHash: sha256(flow)}})).toMatchObject({status: 'INVALID', flow: null});
  }
});
test('the actual collection gate consumes per-round complete input but stays closed before missing calibrated tools', async () => {
  const fixture = completeInputFixture();
  const {snapshot} = await import('../scripts/mobile-remediation-snapshot.mjs');
  const source = snapshot();
  expect(source.sourceStatus).toBe('PASS');
  const contract = acceptanceContract();
  const approval = (scope: string) => ({status: 'APPROVED', contractHash: contract.contractHash, scope,
    reviewer: 'offline-fixture-not-device-calibration', at: '2026-11-23', evidenceHash: h});
  const save = (path: string, value: unknown) => writeFileSync(resolve(fixture.runRoot, path), JSON.stringify(value), {mode: 0o600});
  for (const path of ['T0.2', 'T0.3', 'T0.4']) mkdirSync(resolve(fixture.runRoot, path), {mode: 0o700});
  save('source-manifest.json', source);
  save('package-manifest.json', {...identity, sourceHash: source.sourceHash, buildSourceHash: source.sourceHash});
  save('credentials.json', {username: 'offline-test', password: 'private-test-secret'});
  save('T0.2/contract-check.json', {status: 'APPROVED', contractHash: contract.contractHash,
    approvals: Object.fromEntries(['performance', 'input', 'material', 'motion'].map(scope => [scope, approval(scope)]))});
  save('T0.3/motion-ledger.json', {status: 'APPROVED', sourceStatus: 'PASS', contractHash: contract.contractHash,
    rows: contract.requiredMotions.map((sourceKey: string) => ({sourceKey})),
    approvals: contract.requiredMotions.map((sourceKey: string) => ({sourceKey, recipeKey: `source:${sourceKey}`,
      resolvedBehavior: 'offline-fixture-only', touchTrigger: 'offline-fixture-only', drivesJobCompletion: false, approval: approval(`motion:${sourceKey}`)}))});
  save('T0.4/calibration.json', {device: identity.device, appId: identity.appId, platform: 'android', sourceHash: source.sourceHash,
    approval: approval('tool-calibration:android')});
  save('approved-environment.json', {status: 'APPROVED', approvedBy: 'offline-fixture-only', approvedAt: '2026-11-23',
    environment: 'local', target: 'http://127.0.0.1:8000', targetApprovalHash: h, allowedScenarios: ['navigation-integration'],
    serial: identity.device, platform: 'android', appId: identity.appId, process: identity.process, os: 'offline-fixture', refreshHz: 60, dataMode: 'offline-fixture-only',
    inputApprovals: {'navigation-integration': {rounds: {1: {...fixture.completeInput, sourceHash: source.sourceHash}}}}});
  const options = {task: 'T1.6', scenario: 'navigation-integration', device: identity.device, round: 1, runRoot: fixture.runRoot};
  expect(await api.collectEvidence(options)).toMatchObject({status: 'NOT_RUN', reason: 'Calibrated adb unavailable', commandsExecuted: [],
    dimensions: {function: 'NOT_RUN', visual: 'NOT_RUN', motion: 'NOT_RUN', performance: 'NOT_RUN', stability: 'NOT_RUN'}});
  expect(await api.collectEvidence({...options, round: 2})).toMatchObject({status: 'NOT_RUN', reason: 'Complete task input not approved', commandsExecuted: []});
  writeFileSync(resolve(fixture.runRoot, 'complete.yaml'), fixture.flow + '- {"back":null}\n');
  expect(await api.collectEvidence(options)).toMatchObject({status: 'INVALID', reason: 'Complete task input not approved', commandsExecuted: []});
}, 30000);
