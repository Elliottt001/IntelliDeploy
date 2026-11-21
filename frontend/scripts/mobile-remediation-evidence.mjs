import {existsSync, lstatSync, readFileSync} from 'node:fs';
import {dirname, isAbsolute, relative, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {acceptanceContract, approvalValid, checkContract, repositoryRoot, sha256, writePrivateReceipt} from './mobile-remediation-contract.mjs';
import {snapshot} from './mobile-remediation-snapshot.mjs';

const kinds = ['function', 'visual', 'motion', 'performance', 'stability'];
const digest = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const taskValid = task => /^T[0-7]\.[1-6]$/.test(task ?? '');
export function statusExitCode(status) {
  return status === 'PASS' ? 0 : ['FAIL', 'INVALID'].includes(status) ? 1 : ['NOT_RUN', 'REVIEW_REQUIRED'].includes(status) ? 2 : 1;
}
function privateFile(root, path) {
  if (!isAbsolute(root) || isAbsolute(path) || path.split(/[\\/]/).includes('..')) throw Error('Invalid private path');
  const absolute = resolve(root, path);
  if (relative(root, absolute).startsWith('..')) throw Error('Escaping path');
  for (let parent = dirname(absolute); parent !== dirname(parent); parent = dirname(parent)) {
    if (existsSync(parent) && lstatSync(parent).isSymbolicLink()) throw Error('Symlink parent');
  }
  const stat = lstatSync(absolute);
  if (!stat.isFile() || stat.isSymbolicLink() || (stat.mode & 0o077)) throw Error('Nonprivate evidence');
  return readFileSync(absolute);
}
export function loadScenarioRegistry(root = repositoryRoot) {
  const registry = JSON.parse(readFileSync(resolve(root, 'frontend/native-tests/remediation-scenarios.json'), 'utf8'));
  const contract = acceptanceContract(undefined, {repoRoot: root});
  const errors = [];
  registry.scenarios = registry.scenarios.map(row => ({...row, actions: registry.actionSets[row.actionSet] ?? [], sourceKeys: registry.sourceSets[row.sourceSet] ?? []}));
  if (registry.contractHash !== contract.contractHash || registry.scenarios.length !== 48 || new Set(registry.scenarios.map(row => row.name)).size !== 48) errors.push('Scenario/contract coverage mismatch');
  for (const row of registry.scenarios) {
    if (!taskValid(row.task) || !row.actions.length || !row.sourceKeys.length || row.sourceKeys.some(key => !contract.requiredMotions.includes(key))) errors.push(`Invalid scenario binding:${row.name}`);
    for (const action of row.actions) {
      if (action.kind === 'openLink') {
        if (!/^intellideploy:\/\/[a-z/-]*$/.test(action.uri)) errors.push(`Unsafe app link:${row.name}`);
        continue;
      }
      if (!['tapOn', 'assertVisible', 'swipe'].includes(action.kind) || !action.id || !action.source || action.source.split('/').includes('..')) { errors.push(`Invalid action:${row.name}`); continue; }
      try {
        const text = readFileSync(resolve(root, 'frontend', action.source), 'utf8');
        const marker = action.template ?? action.id;
        if (!text.includes(marker)) errors.push(`Missing source testID:${row.name}:${action.id}`);
        if (action.template) {
          const pattern = action.template.split(/\$\{[^}]+\}/).map(part => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[a-zA-Z0-9_-]+');
          if (!new RegExp(`^${pattern}$`).test(action.id)) errors.push(`Template testID mismatch:${row.name}`);
        }
      } catch { errors.push(`Missing testID source:${row.name}`); }
    }
  }
  return {...registry, errors};
}
export function verifyEvidence(manifest, options = {}) {
  const {task, kind, baseDir = ''} = options;
  const scope = {task, kind, scenario: manifest?.scenario ?? null, platform: manifest?.identity?.platform ?? null,
    performance: ['emulator', 'simulator'].includes(manifest?.identity?.deviceType) ? 'simulation' : 'real-device'};
  const evidenceHashes = [];
  const result = (status, reason, requiredConditions = []) => ({status, reason, requiredConditions, evidenceHashes, scope, release_ready: false});
  if (!taskValid(task) || !kinds.includes(kind)) return result('INVALID', 'Unknown task or independent dimension');
  if (!manifest) return result('NOT_RUN', 'Evidence manifest absent', ['Provide private matching manifest and original evidence']);
  if (manifest.task !== task || manifest.kind !== kind) return result('INVALID', 'Task/dimension scope mismatch');
  if (manifest.synthetic !== false) return result('INVALID', 'Synthetic or unknown evidence origin cannot certify product');
  if (manifest.presentation && !['android-frame-timeline', 'ios-instruments-presentation'].includes(manifest.presentation.source)) return result('INVALID', 'RAF/capture cadence/host FPS is not actual display');
  if (manifest.clock && manifest.clock.verified !== true) return result('INVALID', 'Unverified/discontinuous clocks');
  if (manifest.dataLoss !== undefined && (!Number.isFinite(manifest.dataLoss) || manifest.dataLoss !== 0)) return result('INVALID', 'Trace data loss or unknown loss');
  const id = manifest.identity;
  if (!id || !['android', 'ios'].includes(id.platform)) return result('NOT_RUN', 'Native identity missing', ['Actual platform/device/source/package identity']);
  const hashes = ['sourceHash', 'buildSourceHash', 'packageHash', 'embeddedJsHash', 'loadedBundleHash'];
  if (hashes.some(key => !digest(id[key]))) return result('NOT_RUN', 'Package/source/bundle evidence missing', ['Controlled package and embedded/loaded JS hashes']);
  if (id.sourceHash !== id.buildSourceHash || id.embeddedJsHash !== id.loadedBundleHash) return result('INVALID', 'Built source or loaded bundle mismatch');
  if (!Array.isArray(manifest.artifacts) || !manifest.artifacts.length) return result('NOT_RUN', 'Original evidence absent', ['Original trace/screens/recording/API receipts']);
  for (const artifact of manifest.artifacts) {
    if (typeof artifact.path !== 'string' || !digest(artifact.hash)) return result('INVALID', 'Malformed evidence hash/path');
    let bytes;
    try { bytes = privateFile(baseDir, artifact.path); }
    catch (error) { return result(error.code === 'ENOENT' ? 'NOT_RUN' : 'INVALID', 'Evidence missing or nonprivate/escaping/symlink path'); }
    if (sha256(bytes) !== artifact.hash) return result('INVALID', 'Original evidence hash mismatch');
    evidenceHashes.push({hash: artifact.hash, role: artifact.role ?? null});
    if (!bytes.length) return result('NOT_RUN', 'Empty original evidence', ['Nonempty actual evidence; no empty trace PASS']);
  }
  const roles = {visual: ['source-screenshot', 'product-screenshot', 'visual-review'], motion: ['continuous-recording', 'keyframes', 'motion-review'],
    function: ['native-input-result', 'real-api-function-receipt'], performance: ['trace'], stability: ['trace', 'lifecycle', 'resource-bytes', 'real-api-function-receipt']}[kind];
  if (roles.some(role => !manifest.artifacts.some(artifact => artifact.role === role))) return result('NOT_RUN', 'Independent dimension artifacts missing', roles.map(role => `Provide matching ${role}`));
  if (scope.performance === 'simulation' && ['performance', 'stability'].includes(kind)) return result('NOT_RUN', 'Simulation diagnostics cannot sign physical-device acceptance', ['Physical device actual presentation evidence']);
  if (id.platform === 'ios' && ['performance', 'stability'].includes(kind)) return result('NOT_RUN', 'iOS actual presentation adapter not calibrated', ['iOS target-process Instruments Animation Hitches/Metal actual presentation export calibration']);
  if (!id.device || !id.appId || !id.process || id.deviceType !== 'physical' || !id.embedded || !['profile', 'release'].includes(id.buildMode)) return result('NOT_RUN', 'Controlled preinstalled embedded profile package required', ['Physical device,process,appId,embedded profile build evidence']);
  const registry = loadScenarioRegistry();
  const scenario = registry.scenarios.find(row => row.name === manifest.scenario);
  if (!scenario || registry.errors.length) return result('INVALID', 'Unregistered scenario or invalid registry');
  if (kind === 'performance') {
    if (!Array.isArray(manifest.rounds) || manifest.rounds.length !== 3 || new Set(manifest.rounds.map(round => round.round)).size !== 3
      || manifest.rounds.some(round => ![1, 2, 3].includes(round.round))) return result('NOT_RUN', 'Three complete activity rounds required', ['Three independent rounds with native input-active windows']);
    for (const round of manifest.rounds) {
      if (!Array.isArray(round.activeSegments) || !round.activeSegments.length) return result('NOT_RUN', 'Native activity windows absent', ['At least10s real activity per round, idle separate']);
      let total = 0, end = -Infinity;
      for (const segment of round.activeSegments) {
        if (![segment.startMs, segment.endMs].every(Number.isFinite) || segment.endMs <= segment.startMs || segment.startMs < end) return result('INVALID', 'Overlapping or invalid native activity windows');
        if (segment.origin !== 'native-input' || !digest(segment.inputEvidenceHash)) return result('NOT_RUN', 'Activity has no native input evidence', ['Native clock-aligned activity, not source spans/idle alone']);
        total += segment.endMs - segment.startMs; end = segment.endMs;
      }
      if (total < 10000) return result('NOT_RUN', 'Less than ten seconds real activity', ['At least10s effective activity each round']);
    }
  }
  if (kind === 'stability' && (!manifest.continuousSegment || manifest.continuousSegment.durationMs < 1200000
    || manifest.foregroundBackgroundCycles < 5 || manifest.independentRestart !== true)) return result('NOT_RUN', 'Continuous stability evidence missing', ['20min continuous window,5 lifecycle cycles and independent restart']);
  const contract = acceptanceContract();
  if (checkContract(contract).referenceStatus !== 'PASS' || manifest.contractHash !== contract.contractHash) return result('INVALID', 'Contract/hash/reference mismatch');
  const needed = kind === 'visual' ? ['material'] : kind === 'motion' ? ['motion'] : ['performance', 'input'];
  if (needed.some(name => !approvalValid(manifest.approvals?.[name], contract.contractHash, name))) return result('REVIEW_REQUIRED', 'Required human policy review absent/stale', needed.map(name => `Approved ${name} evidence bound to contractHash`));
  // A signed manifest is not a calibrated parser. Raw device adapters must be
  // proven against real app/display layers before any dimension can emit PASS.
  return result('NOT_RUN', 'Actual-device adapter calibration incomplete', [`Calibrated ${kind} raw-evidence adapter and independent scoped acceptance`, 'Matching current source/environment/installed-package probes']);
}
export function collectionPreflight(options = {}) {
  const {task, scenario, device, round, runRoot} = options;
  const requiredConditions = [], evidenceHashes = [];
  const result = (status, reason) => ({status, reason, requiredConditions, evidenceHashes, scope: {task, scenario, round}, commandsExecuted: [], release_ready: false});
  const registry = loadScenarioRegistry();
  const row = registry.scenarios.find(item => item.name === scenario);
  if (!taskValid(task) || !row || ![1, 2, 3].includes(round) || !/^[A-Za-z0-9][A-Za-z0-9-]*$/.test(device ?? '') || !isAbsolute(runRoot ?? '')) return result('INVALID', 'Invalid task/scenario/device/round/private run root');
  if (row.task !== task || registry.errors.length) return result('INVALID', 'Scenario task or source testID binding mismatch');
  if (existsSync(runRoot) && (lstatSync(runRoot).isSymbolicLink() || (lstatSync(runRoot).mode & 0o077))) return result('INVALID', 'Run root must be private and not a symlink');
  const inputs = {};
  for (const path of ['approved-environment.json', 'source-manifest.json', 'package-manifest.json', 'credentials.json', 'T0.2/contract-check.json', 'T0.3/motion-ledger.json']) {
    try { const bytes = privateFile(runRoot, path); inputs[path] = JSON.parse(bytes); if (path !== 'credentials.json') evidenceHashes.push({role: path, hash: sha256(bytes)}); }
    catch (error) { if (error.code !== 'ENOENT') return result('INVALID', 'Malformed/nonprivate input; secrets not emitted'); requiredConditions.push(`Provide private ${path}`); }
  }
  if (requiredConditions.length) return result('NOT_RUN', 'Collection prerequisites absent; no command executed');
  const env = inputs['approved-environment.json'], pkg = inputs['package-manifest.json'], source = inputs['source-manifest.json'];
  if (env.status !== 'APPROVED' || !env.approvedBy || !Number.isFinite(Date.parse(env.approvedAt)) || !['local', 'boe'].includes(env.environment)) return result('INVALID', 'Unknown/production environment forbidden');
  if (!env.target || !env.targetApprovalHash || !digest(env.targetApprovalHash) || !env.allowedScenarios?.includes(scenario)) return result('INVALID', 'Target/scenario authorization absent');
  if (env.environment === 'local') {
    try { const url = new URL(env.target); if (!['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) || !['http:', 'https:'].includes(url.protocol)) return result('INVALID', 'Local target is not loopback'); }
    catch { return result('INVALID', 'Invalid local target'); }
  }
  if (env.serial !== device || !row.platforms.includes(env.platform) || !env.appId || !env.process || !env.os || !Number.isFinite(env.refreshHz) || env.refreshHz <= 0 || !env.dataMode) return result('INVALID', 'Approved device/process/OS/refresh/data scope mismatch');
  if (pkg.device !== device || pkg.platform !== env.platform || pkg.appId !== env.appId || pkg.sourceHash !== source.sourceHash || pkg.embeddedJsHash !== pkg.loadedBundleHash) return result('INVALID', 'Preinstalled package/bundle/device mismatch');
  if (!['packageHash', 'embeddedJsHash', 'loadedBundleHash'].every(key => digest(pkg[key])) || source.sourceStatus !== 'PASS') return result('NOT_RUN', 'Source/package identity incomplete');
  const current = snapshot();
  if (current.sourceStatus !== 'PASS' || current.sourceHash !== source.sourceHash) return result('INVALID', 'Current WIP/source differs from approved build input');
  const contract = acceptanceContract(), check = inputs['T0.2/contract-check.json'], ledger = inputs['T0.3/motion-ledger.json'];
  if (check.contractHash !== contract.contractHash || ledger.contractHash !== contract.contractHash || ledger.sourceStatus !== 'PASS'
    || ledger.rows?.length !== 98 || ledger.rows.some(item => !contract.requiredMotions.includes(item.sourceKey))) return result('INVALID', 'Contract/motion ledger identity mismatch');
  const credentials = inputs['credentials.json'];
  if (!credentials.username || !credentials.password) return result('NOT_RUN', 'Private controlled-account credentials absent');
  requiredConditions.push(...row.requiredConditions);
  if (check.status !== 'APPROVED' || ledger.status !== 'APPROVED') return result('REVIEW_REQUIRED', 'Contract and per-tuple semantics await approval; no runtime consumption');
  requiredConditions.push('Actual target testID visibility and installed-package probe', 'Calibrated Android app/display FrameTimeline processor or iOS Instruments adapter', 'Approved complete task input overlay and native activity windows');
  return result('NOT_RUN', 'Device collection adapter not calibrated; no command executed');
}
function argumentsFor(argv, allowed) {
  const values = {};
  for (let i = 0; i < argv.length; i += 2) {
    if (!allowed.includes(argv[i]) || !argv[i + 1] || values[argv[i].slice(2)] !== undefined) throw Error('Invalid CLI arguments');
    values[argv[i].slice(2)] = argv[i + 1];
  }
  if (Object.keys(values).length !== allowed.length) throw Error('Missing CLI argument');
  return values;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const mode = process.argv[2];
    let result;
    if (mode === 'verify') {
      const args = argumentsFor(process.argv.slice(3), ['--task', '--kind', '--input', '--output']);
      if (!isAbsolute(args.input)) throw Error('Private absolute manifest path required');
      let manifest = null;
      try { manifest = JSON.parse(privateFile(dirname(args.input), args.input.split('/').at(-1))); }
      catch (error) {
        if (error.code !== 'ENOENT') result = {status: 'INVALID', reason: 'Malformed/nonprivate evidence manifest', requiredConditions: [], evidenceHashes: [], scope: {task: args.task, kind: args.kind}, release_ready: false};
      }
      result ??= verifyEvidence(manifest, {task: args.task, kind: args.kind, baseDir: dirname(args.input)});
      writePrivateReceipt(args.output, result);
    } else if (mode === 'collect') {
      const args = argumentsFor(process.argv.slice(3), ['--task', '--scenario', '--device', '--round', '--run-root']);
      result = collectionPreflight({task: args.task, scenario: args.scenario, device: args.device, round: Number(args.round), runRoot: args['run-root']});
      // Unique per-device/round receipts; no existing index or failed run replaced.
      if (!taskValid(args.task) || !/^[A-Za-z0-9-]+$/.test(args.device) || ![1, 2, 3].includes(Number(args.round)) || !isAbsolute(args['run-root'])) throw Error('Unsafe output scope');
      writePrivateReceipt(resolve(args['run-root'], args.task, args.device, `round-${args.round}`, `collection-${Date.now()}.json`), result);
    } else throw Error('Expected collect or verify');
    console.log(JSON.stringify({status: result.status, scope: result.scope, requiredConditions: result.requiredConditions}));
    process.exitCode = statusExitCode(result.status);
  } catch { console.error('Evidence command rejected invalid/private inputs/output; secrets and existing receipts untouched'); process.exitCode = 1; }
}
