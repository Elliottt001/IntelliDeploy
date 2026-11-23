import {chmodSync, existsSync, lstatSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {dirname, isAbsolute, relative, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {acceptanceContract, approvalValid, checkContract, repositoryRoot, sha256, writePrivateReceipt} from './mobile-remediation-contract.mjs';
import {snapshot} from './mobile-remediation-snapshot.mjs';
import {runAcceptance} from './run-native-acceptance.mjs';

const kinds = ['function', 'visual', 'motion', 'performance', 'stability'];
const digest = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const taskValid = task => /^T[0-7]\.[1-6]$/.test(task ?? '');
const percentile = (values, ratio) => [...values].sort((a, b) => a - b)[Math.ceil(values.length * ratio) - 1];
export function parseFrameTimelineCsv(csv) {
  const lines = csv.trim().split(/\r?\n/);
  if (lines.shift() !== '"display_frame_token","presented_ns","deadline_ns"') return {status: 'INVALID', rows: []};
  const rows = [];
  for (const line of lines.filter(Boolean)) {
    const fields = line.split(',');
    if (fields.length !== 3 || fields.some(value => !/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)))) return {status: 'INVALID', rows: []};
    const [display_frame_token, presented_ns, deadline_ns] = fields.map(Number);
    rows.push({display_frame_token, presented_ns, deadline_ns});
  }
  return {status: rows.length ? 'DECODED' : 'NOT_RUN', rows};
}
export function analyzePresentation(input) {
  const result = (status, reason, extra = {}) => ({status, reason, ...extra, release_ready: false});
  const expectedSource = input.platform === 'android' ? 'android-frame-timeline' : 'ios-instruments-presentation';
  if (!['android', 'ios'].includes(input.platform) || input.source !== expectedSource) return result('INVALID', 'Actual presentation source required');
  if (input.clockVerified !== true || !Array.isArray(input.dataLossStats)) return result('NOT_RUN', 'Clock alignment and loss query required');
  if (input.dataLossStats.some(row => !Number.isFinite(row.value) || row.value !== 0)) return result('INVALID', 'Trace lost data');
  if (!digest(input.traceHash) || !Number.isFinite(input.refreshHz) || input.refreshHz <= 0) return result('INVALID', 'Trace/refresh identity missing');
  const frames = new Map();
  for (const row of input.rows ?? []) {
    if (![row.display_frame_token, row.presented_ns, row.deadline_ns].every(Number.isSafeInteger) || row.presented_ns < 0 || row.deadline_ns < 0) return result('INVALID', 'Invalid actual display row');
    const previous = frames.get(row.display_frame_token);
    if (previous && (previous.presented_ns !== row.presented_ns || previous.deadline_ns !== row.deadline_ns)) return result('INVALID', 'Conflicting display token');
    frames.set(row.display_frame_token, row);
  }
  const rows = [...frames.values()].sort((a, b) => a.presented_ns - b.presented_ns);
  if (rows.some((row, i) => i && row.presented_ns === rows[i - 1].presented_ns)) return result('INVALID', 'Duplicate presentation timestamp');
  const segments = input.activeSegments ?? [];
  let activityMs = 0, end = -Infinity;
  for (const segment of segments) {
    if (![segment.startMs, segment.endMs].every(Number.isFinite) || segment.startMs < 0 || segment.endMs <= segment.startMs || segment.startMs < end) return result('INVALID', 'Invalid/overlapping active windows');
    end = segment.endMs; activityMs += segment.endMs - segment.startMs;
  }
  if (activityMs < 10000 || rows.length < 2) return result('NOT_RUN', 'Ten seconds real activity and actual presentation rows required');
  const intervals = [], activeRows = [];
  let sampledNs = 0;
  for (const segment of segments) {
    const selected = rows.filter(row => row.presented_ns / 1e6 >= segment.startMs && row.presented_ns / 1e6 <= segment.endMs);
    if (selected.length < 2) return result('NOT_RUN', 'Active window has no actual display intervals');
    activeRows.push(...selected);
    sampledNs += selected.at(-1).presented_ns - selected[0].presented_ns;
    for (let i = 1; i < selected.length; i++) intervals.push((selected[i].presented_ns - selected[i - 1].presented_ns) / 1e6);
  }
  const sampledMs = sampledNs / 1e6;
  if (sampledMs < 10000) return result('NOT_RUN', 'Actual active interval coverage below ten seconds');
  let late = 0, run = 0, consecutiveLateFrames = 0;
  for (const row of activeRows) {
    if (row.presented_ns > row.deadline_ns) { late++; run++; consecutiveLateFrames = Math.max(consecutiveLateFrames, run); } else run = 0;
  }
  const latencies = [];
  for (const row of input.inputRows ?? []) {
    if (![row.injected_ns, row.first_visual_ns].every(Number.isSafeInteger) || row.injected_ns < 0 || row.first_visual_ns < row.injected_ns) return result('INVALID', 'Invalid native input/first visual clock');
    latencies.push((row.first_visual_ns - row.injected_ns) / 1e6);
  }
  return result('READY_FOR_VERIFICATION', 'Arithmetic only, not native acceptance', {activityMs, sampledMs, samples: frames.size,
    metrics: {fps: intervals.length * 1000 / sampledMs, p95Ms: percentile(intervals, .95), maxMs: Math.max(...intervals),
      missedDeadlineRatio: late / activeRows.length, consecutiveLateFrames, inputP95Ms: latencies.length ? percentile(latencies, .95) : null, inputMaxMs: latencies.length ? Math.max(...latencies) : null},
    requiredConditions: ['Calibrated raw trace adapter and device/package/loaded bundle identity', 'Clock-aligned native input/first visual proof', 'Matching independent scope and human contract approval']});
}
export function androidProcessorPlan({processor, trace, appId, layerName}) {
  if (!isAbsolute(processor ?? '') || !processor.endsWith('.py') || !isAbsolute(trace ?? '') || !/^[a-zA-Z0-9_.]+$/.test(appId ?? '')
    || typeof layerName !== 'string' || !layerName.startsWith(`TX - ${appId}/`) || /['"\r\n\\]/.test(layerName)) throw Error('Invalid approved Android processor target');
  const sql = `SELECT DISTINCT a.display_frame_token,d.ts+d.dur AS presented_ns,e.ts+e.dur AS deadline_ns FROM actual_frame_timeline_slice a JOIN process p ON p.upid=a.upid JOIN actual_frame_timeline_slice d ON a.display_frame_token=d.display_frame_token AND d.surface_frame_token IS NULL JOIN expected_frame_timeline_slice e ON e.display_frame_token=d.display_frame_token AND e.surface_frame_token IS NULL WHERE p.name='${appId}' AND a.layer_name='${layerName}' AND a.present_type IN ('Early Present','On-time Present','Late Present') AND d.present_type IN ('Early Present','On-time Present','Late Present') AND d.dur>=0 ORDER BY presented_ns`;
  const queries = [{role: 'presentation', sql}, {role: 'loss', sql: "SELECT name,value FROM stats WHERE severity='data_loss' AND value>0"},
    {role: 'clock', sql: 'SELECT clock_id,ts-clock_value AS offset_ns FROM clock_snapshot ORDER BY clock_id,ts'}];
  return {queries: queries.map(query => ({...query, executable: 'python3', args: [processor, 'query', trace, query.sql]})), status: 'NOT_RUN', reason: 'Plan only; processor/layer/clock calibration and execution approval required'};
}
function completeCommandsValid(commands, budget = {count: 0}, multiplier = 1) {
  if (!Array.isArray(commands) || !commands.length) return false;
  const simple = ['tapOn', 'assertVisible', 'assertNotVisible', 'swipe', 'back', 'hideKeyboard', 'inputText', 'eraseText', 'scroll', 'scrollUntilVisible', 'extendedWaitUntil', 'waitForAnimationToEnd', 'openLink'];
  const credential = /^\$\{MAESTRO_(?:USERNAME|PASSWORD|OTHER_USERNAME|OTHER_PASSWORD|JOB_ID|DELIVERY_APP_ID)\}$/;
  const staticValue = value => {
    if (typeof value === 'string') return !value.includes('${');
    if (value === null || typeof value === 'boolean') return true;
    if (typeof value === 'number') return Number.isFinite(value);
    if (Array.isArray(value)) return value.every(staticValue);
    return value && typeof value === 'object' && Object.entries(value).every(([key, child]) => !key.includes('${') && staticValue(child));
  };
  for (const command of commands) {
    if (!command || typeof command !== 'object' || Array.isArray(command) || Object.keys(command).length !== 1 || (budget.count += multiplier) > 10000) return false;
    const [kind, value] = Object.entries(command)[0];
    if (kind === 'repeat') {
      if (!value || Object.keys(value).some(key => !['times', 'commands'].includes(key)) || !Number.isInteger(value.times) || value.times < 1 || value.times > 1000
        || !completeCommandsValid(value.commands, budget, multiplier * value.times)) return false;
    } else if (kind === 'runFlow') {
      // Inline commands only: no external paths, scripts, env or conditions.
      if (!value || Object.keys(value).length !== 1 || !completeCommandsValid(value.commands, budget, multiplier)) return false;
    } else if (!simple.includes(kind) || (!(kind === 'inputText' && typeof value === 'string' && credential.test(value)) && !staticValue(value))) return false;
    if (kind === 'openLink' && (typeof value !== 'string' || !/^intellideploy:\/\/[a-zA-Z0-9_/?=&%.-]*$/.test(value))) return false;
  }
  return true;
}
function readCompleteInput({scenario, appId, platform, runRoot, device, round, sourceHash, completeInput}) {
  const empty = (status, reason) => ({status, reason, commands: [], flow: null, flowHash: null});
  if (!completeInput) return empty('NOT_RUN', 'Composite scenario requires calibrated complete input; atomic actions cannot substitute');
  const scope = `input:${scenario.task}:${scenario.name}:${device}:round-${round}`;
  if (!approvalValid(completeInput, acceptanceContract().contractHash, scope) || !digest(sourceHash) || ![1, 2, 3].includes(round)
    || completeInput.sourceHash !== sourceHash || completeInput.registryHash !== sha256(JSON.stringify(scenario))
    || completeInput.task !== scenario.task || completeInput.scenario !== scenario.name || completeInput.device !== device
    || completeInput.round !== round || completeInput.platform !== platform || completeInput.appId !== appId) return empty('REVIEW_REQUIRED', 'Complete input approval/source/registry/device/round scope missing or stale');
  let flow;
  try {
    const bytes = privateFile(runRoot, completeInput.path);
    if (!digest(completeInput.flowHash) || bytes.length > 1024 * 1024 || sha256(bytes) !== completeInput.flowHash) return empty('INVALID', 'Complete input hash/size mismatch');
    flow = bytes.toString('utf8');
    // Same JSON-line Maestro dialect as our atomic generator. Calibrated
    // child flows must be inlined before approval; nothing is evaluated here.
    const documents = flow.split(/^---\s*$/m);
    if (documents.length !== 2) throw Error('Invalid document');
    const header = {};
    for (const line of documents[0].split(/\r?\n/).filter(line => line.trim() && !line.trimStart().startsWith('#'))) {
      const match = /^(appId|name):\s*(.+)$/.exec(line);
      if (!match || Object.hasOwn(header, match[1])) throw Error('Invalid header');
      header[match[1]] = JSON.parse(match[2]);
    }
    if (header.appId !== appId || header.name !== undefined && (typeof header.name !== 'string' || header.name.includes('${'))) throw Error('Unbound header');
    const commands = documents[1].split(/\r?\n/).filter(line => line.trim() && !line.trimStart().startsWith('#')).map(line => {
      if (!line.startsWith('- ')) throw Error('Invalid command line');
      return JSON.parse(line.slice(2));
    });
    if (!completeCommandsValid(commands)) throw Error('Unsafe/unbound commands');
    return {status: 'VALIDATED_INPUT', reason: 'Bound complete input only, not device coverage or runtime acceptance', commands, flow, flowHash: completeInput.flowHash};
  } catch (error) { return empty(error.code === 'ENOENT' ? 'NOT_RUN' : 'INVALID', 'Complete input absent or malformed/nonprivate/unsafe; content not emitted'); }
}
export function compileScenarioInput({scenario, appId, platform, runRoot = undefined, device = undefined, round = undefined, sourceHash = undefined, completeInput = undefined}) {
  const empty = (status, reason) => ({status, reason, commands: [], flow: null, flowHash: null});
  if (!scenario || !/^[a-zA-Z0-9_.]+$/.test(appId ?? '') || !scenario.platforms?.includes(platform)) return empty('INVALID', 'Invalid scenario/platform/appId');
  if (scenario.toolOnly) return empty('NOT_RUN', 'Tool-only scenario cannot drive App input');
  const registered = loadScenarioRegistry().scenarios.find(row => row.name === scenario.name && row.task === scenario.task);
  if (!registered || scenario.repeat !== registered.repeat || !scenario.actions?.length || scenario.actions.some(action => !registered.actions.some(allowed => JSON.stringify(allowed) === JSON.stringify(action)))) return empty('INVALID', 'Unregistered input, repetition or source testID');
  if (registered.completeInputRequired || scenario.completeInputRequired) return readCompleteInput({scenario: registered, appId, platform, runRoot, device, round, sourceHash, completeInput});
  const commands = scenario.actions.map(action => action.kind === 'openLink' ? {openLink: action.uri}
    : action.kind === 'swipe' ? {swipe: {from: {id: action.id}, direction: action.direction, duration: action.durationMs}}
    : {[action.kind]: {id: action.id}});
  const repeated = [{repeat: {times: scenario.repeat, commands}}];
  const flow = `appId: ${JSON.stringify(appId)}\nname: ${JSON.stringify(`${scenario.task} ${scenario.name} controlled input`)}\n---\n${repeated.map(command => `- ${JSON.stringify(command)}`).join('\n')}\n`;
  return {status: 'REVIEW_REQUIRED', reason: 'Generated input does not approve complete action/data/timing coverage', commands: repeated, flow, flowHash: sha256(flow)};
}
export function capturePlan({platform, device, process, appId, durationMs, runDirectory, traceId, tools}) {
  if (!['android', 'ios'].includes(platform) || !/^[A-Za-z0-9-]+$/.test(device ?? '') || !/^[A-Za-z0-9_.-]+$/.test(process ?? '')
    || !/^[A-Za-z0-9_.]+$/.test(appId ?? '') || !/^[A-Za-z0-9-]+$/.test(traceId ?? '') || !isAbsolute(runDirectory ?? '')
    || !Number.isInteger(durationMs) || durationMs < 10000 || durationMs > 1800000) throw Error('Invalid controlled capture scope');
  const remoteTrace = `/data/local/tmp/intellideploy-remediation-${traceId}.pftrace`;
  const trace = resolve(runDirectory, platform === 'android' ? 'display.pftrace' : 'hitches.trace');
  const flow = resolve(runDirectory, 'input.yaml');
  const steps = platform === 'android' ? [
    {role: 'trace-start', executable: tools.adb, args: ['-s', device, 'shell', 'perfetto', '--background-wait', '--txt', '-c', '-', '-o', remoteTrace]},
    {role: 'input', flow},
    {role: 'trace-wait', durationMs},
    {role: 'trace-pull', executable: tools.adb, args: ['-s', device, 'pull', remoteTrace, trace]},
  ] : [
    {role: 'trace-record', executable: tools.xcrun, args: ['xctrace', 'record', '--template', 'Animation Hitches', '--device', device, '--attach', process, '--time-limit', `${Math.ceil(durationMs / 1000)}s`, '--output', trace]},
    {role: 'input', flow},
    {role: 'trace-export', executable: tools.xcrun, args: ['xctrace', 'export', '--input', trace, '--toc', '--output', resolve(runDirectory, 'hitches-toc.xml')]},
  ];
  return {status: 'PLANNED_NOT_RUN', steps, trace, flow, remoteTrace: platform === 'android' ? remoteTrace : null, durationMs,
    requiredConditions: ['Approved environment/package/input and calibrated actual-device tools', 'Preinstalled running target; no build/install/start permitted']};
}
export function validateInstalledProbe(probe, env, pkg) {
  const keys = ['packageHash', 'sourceHash', 'embeddedJsHash', 'loadedBundleHash'];
  const valid = probe?.synthetic === false && probe.deviceType === 'physical' && probe.device === env.serial && probe.appId === env.appId
    && probe.platform === env.platform && probe.process === env.process && probe.environment === env.environment && probe.apiTarget === env.target
    && keys.every(key => digest(probe[key]) && probe[key] === pkg[key]) && probe.sourceHash === pkg.buildSourceHash && probe.loadedBundleHash === pkg.embeddedJsHash;
  return {status: valid ? 'VALIDATED_IDENTITY' : 'INVALID', reason: valid ? 'Installed app identity only, not runtime acceptance' : 'Actual installed source/bundle/device/API target differs from approval'};
}
export function reviewCollectionPrerequisites(check, ledger) {
  const contract = acceptanceContract();
  if (check.contractHash !== contract.contractHash || ledger.contractHash !== contract.contractHash || ledger.sourceStatus !== 'PASS'
    || ledger.rows?.length !== 98 || new Set(ledger.rows.map(row => row.sourceKey)).size !== 98 || ledger.rows.some(row => !contract.requiredMotions.includes(row.sourceKey))) return {status: 'INVALID', reason: 'Exact contract/tuple identity mismatch'};
  const contractCheck = checkContract(contract, {approvals: check.approvals ?? check.contract?.approvals});
  if (contractCheck.status === 'FAIL') return {status: 'INVALID', reason: 'Contract references changed'};
  if (contractCheck.status !== 'APPROVED') return {status: 'REVIEW_REQUIRED', reason: 'Missing bound contract approval evidence'};
  for (const row of ledger.rows) {
    const review = ledger.approvals?.find(item => item.sourceKey === row.sourceKey);
    if (!review || review.recipeKey !== `source:${row.sourceKey}` || !review.resolvedBehavior || review.resolvedBehavior === 'UNRESOLVED'
      || !review.touchTrigger || review.drivesJobCompletion !== false || !approvalValid(review.approval, contract.contractHash, `motion:${row.sourceKey}`)) return {status: 'REVIEW_REQUIRED', reason: 'Per-tuple source/touch/business approval incomplete'};
  }
  return {status: 'APPROVED', reason: 'Review prerequisites only, not device/function acceptance'};
}
function calibratedCollection(options, gate) {
  const refuse = (status, reason, requiredConditions) => ({...gate, status, reason, requiredConditions});
  let calibration;
  try { calibration = JSON.parse(privateFile(options.runRoot, 'T0.4/calibration.json')); }
  catch (error) { return refuse(error.code === 'ENOENT' ? 'NOT_RUN' : 'INVALID', 'Actual device calibration absent or invalid', ['Provide private T0.4/calibration.json']); }
  const env = JSON.parse(privateFile(options.runRoot, 'approved-environment.json'));
  const source = JSON.parse(privateFile(options.runRoot, 'source-manifest.json'));
  const contract = acceptanceContract();
  const reviews = reviewCollectionPrerequisites(JSON.parse(privateFile(options.runRoot, 'T0.2/contract-check.json')), JSON.parse(privateFile(options.runRoot, 'T0.3/motion-ledger.json')));
  if (reviews.status !== 'APPROVED') return refuse(reviews.status, reviews.reason, ['Full bound contract and per-tuple review evidence, not global status labels']);
  if (!approvalValid(calibration.approval, contract.contractHash, `tool-calibration:${env.platform}`) || calibration.sourceHash !== source.sourceHash
    || calibration.device !== options.device || calibration.appId !== env.appId || calibration.platform !== env.platform) return refuse('REVIEW_REQUIRED', 'Calibration approval/source/device scope missing or stale', ['Human actual-device calibration bound to tool/schema/source/device hashes']);
  const scenario = loadScenarioRegistry().scenarios.find(row => row.name === options.scenario);
  const inputApproval = scenario.completeInputRequired ? env.inputApprovals?.[options.scenario]?.rounds?.[options.round] : env.inputApprovals?.[options.scenario];
  const input = compileScenarioInput({scenario, appId: env.appId, platform: env.platform, runRoot: options.runRoot, device: options.device,
    round: options.round, sourceHash: source.sourceHash, completeInput: inputApproval});
  const inputValid = scenario.completeInputRequired ? input.status === 'VALIDATED_INPUT'
    : input.flow && approvalValid(inputApproval, contract.contractHash, `input:${options.task}:${options.scenario}`) && inputApproval.flowHash === input.flowHash;
  if (!inputValid) return refuse(scenario.completeInputRequired ? input.status : 'REVIEW_REQUIRED', 'Complete task input not approved', ['Private self-contained JSON-line Maestro input, exact flow/registry/source/device/round hash approval; calibrated child flows must be inlined']);
  const requiredTools = env.platform === 'android' ? ['adb', 'maestro', 'processor', 'identityProbe'] : ['xcrun', 'maestro', 'presentationExporter', 'identityProbe'];
  const tools = {};
  for (const name of requiredTools) {
    const tool = calibration.tools?.[name];
    try {
      if (!tool || !isAbsolute(tool.path) || !digest(tool.hash) || lstatSync(tool.path).isSymbolicLink() || sha256(readFileSync(tool.path)) !== tool.hash
        || (name === 'identityProbe' && tool.mode !== 'READ_ONLY_NATIVE_IDENTITY_NO_API')) throw Error('Unverified tool');
      tools[name] = tool.path;
    } catch { return refuse('NOT_RUN', `Calibrated ${name} unavailable`, [`Provide existing approved ${name} path/hash; do not install implicitly`]); }
  }
  // No guessed iOS XML schema or target layer: calibration must be actual.
  if (env.platform === 'ios' && (!calibration.templates?.includes('Animation Hitches') || !digest(calibration.presentationSchemaHash))) return refuse('NOT_RUN', 'iOS actual presentation export schema absent', ['Calibrated iOS actual presentation exporter and schema']);
  if (env.platform === 'android' && (!calibration.layerName?.startsWith(`TX - ${env.appId}/`) || calibration.clockId !== 3)) return refuse('NOT_RUN', 'Android target layer/clock not calibrated', ['Actual app/display layer and boot-clock calibration']);
  return {...gate, status: 'READY_FOR_COLLECTION', reason: 'Prerequisites only; actual probes and evidence still required', requiredConditions: [],
    prepared: {env, tools, calibration, scenario, flow: input.flow, flowHash: input.flowHash}};
}
export async function collectEvidence(options) {
  let gate = collectionPreflight(options);
  const dimensions = Object.fromEntries(kinds.map(kind => [kind, 'NOT_RUN']));
  const commandsExecuted = [];
  if (gate.status !== 'READY_FOR_COLLECTION') return {...gate, dimensions, commandsExecuted};
  const {env, tools, calibration, scenario, flow, flowHash} = gate.prepared;
  const runId = randomUUID();
  const directory = resolve(options.runRoot, options.task, options.device, `round-${options.round}`, runId);
  mkdirSync(directory, {recursive: true, mode: 0o700});
  const durationMs = Math.max(30000, scenario.windows.continuousMs ?? 0);
  const plan = capturePlan({platform: env.platform, device: options.device, process: env.process, appId: env.appId,
    durationMs, runDirectory: directory, traceId: runId, tools});
  writeFileSync(plan.flow, flow, {mode: 0o600, flag: 'wx'});
  const inputHashes = {flow: flowHash, environment: sha256(privateFile(options.runRoot, 'approved-environment.json')), calibration: sha256(privateFile(options.runRoot, 'T0.4/calibration.json'))};
  const beforeSpawn = () => {
    // Re-check all approvals/source immediately before each side effect.
    gate = collectionPreflight(options);
    if (gate.status !== 'READY_FOR_COLLECTION' || inputHashes.environment !== sha256(privateFile(options.runRoot, 'approved-environment.json'))
      || inputHashes.calibration !== sha256(privateFile(options.runRoot, 'T0.4/calibration.json')) || gate.prepared.flowHash !== flowHash
      || sha256(privateFile(directory, 'input.yaml')) !== flowHash) throw Error('Scope changed');
    return true;
  };
  const run = (executable, args, input) => {
    beforeSpawn();
    const result = spawnSync(executable, args, {input, encoding: 'utf8', timeout: Math.max(60000, durationMs + 30000), maxBuffer: 16 * 1024 * 1024});
    commandsExecuted.push({executable, args, exitCode: result.status});
    if (result.status !== 0) throw Error('Controlled command failed');
    return result.stdout;
  };
  try {
    const probePath = resolve(directory, 'identity-before.json');
    run(tools.identityProbe, ['--device', options.device, '--app-id', env.appId, '--output', probePath]);
    const probe = JSON.parse(privateFile(directory, 'identity-before.json'));
    const pkg = JSON.parse(privateFile(options.runRoot, 'package-manifest.json'));
    if (validateInstalledProbe(probe, env, pkg).status !== 'VALIDATED_IDENTITY') throw Error('Installed/loaded/API identity mismatch');
    if (env.platform === 'ios') {
      // Concurrent Instruments startup cannot be guessed from sleeps. The
      // calibrated exporter must provide target startup/presentation evidence.
      return {...gate, prepared: undefined, status: 'NOT_RUN', reason: 'iOS recording readiness handshake must be calibrated on the target', requiredConditions: ['Actual iOS recorder readiness and clock/export handshake'], dimensions, commandsExecuted, runId};
    }
    const config = readFileSync(resolve(repositoryRoot, 'frontend/native-tests/android/remediation-frame-timeline.pbtxt'), 'utf8').replace(/duration_ms: \d+/, `duration_ms: ${durationMs}`);
    const started = Date.now();
    const start = plan.steps.find(step => step.role === 'trace-start');
    const tracePid = run(start.executable, start.args, config).trim();
    if (!/^\d+$/.test(tracePid)) throw Error('Perfetto startup not confirmed');
    const nativeResult = await runAcceptance({device: options.device, flow: plan.flow, output: resolve(directory, 'native-input'), runRoot: options.runRoot, maestro: tools.maestro, beforeSpawn});
    commandsExecuted.push({role: 'native-input', flowHash, exitCode: nativeResult.exitCode});
    await delay(Math.max(0, durationMs + 1000 - (Date.now() - started)));
    const pull = plan.steps.find(step => step.role === 'trace-pull');
    run(pull.executable, pull.args);
    chmodSync(plan.trace, 0o600);
    const queries = androidProcessorPlan({processor: tools.processor, trace: plan.trace, appId: env.appId, layerName: calibration.layerName});
    for (const query of queries.queries) {
      const csv = run(query.executable, query.args);
      writeFileSync(resolve(directory, `${query.role}.csv`), csv, {mode: 0o600, flag: 'wx'});
    }
    run(tools.identityProbe, ['--device', options.device, '--app-id', env.appId, '--output', resolve(directory, 'identity-after.json')]);
    const after = JSON.parse(privateFile(directory, 'identity-after.json'));
    if (validateInstalledProbe(after, env, pkg).status !== 'VALIDATED_IDENTITY') throw Error('Loaded/API identity changed during collection');
    const receipt = {status: 'NOT_RUN', reason: 'Raw trace/input collected; independent native activity, API, visual/motion reviews and three-round verification required',
      scope: {task: options.task, scenario: options.scenario, device: options.device, round: options.round}, runId, directory, dimensions, commandsExecuted, inputHashes,
      evidenceHashes: ['display.pftrace', 'presentation.csv', 'loss.csv', 'clock.csv', 'identity-before.json', 'identity-after.json'].map(path => ({path, hash: sha256(privateFile(directory, path))})), release_ready: false};
    for (const kind of kinds) writePrivateReceipt(resolve(directory, kind, 'manifest.json'), {...receipt, kind});
    return receipt;
  } catch {
    const receipt = {status: 'INVALID', reason: 'Controlled collection/probe failed; partial evidence retained privately', requiredConditions: ['Inspect private partial raw evidence; retry a new run without overwriting'], dimensions, commandsExecuted, runId, release_ready: false};
    writePrivateReceipt(resolve(directory, 'collection-failure.json'), receipt);
    return receipt;
  }
}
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
      if (round.activeSegments.some(segment => !manifest.artifacts.some(artifact => artifact.hash === segment.inputEvidenceHash && artifact.role === 'native-activity'))) return result('INVALID', 'Native activity hash is not a matching raw input artifact');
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
  return calibratedCollection(options, result('NOT_RUN', 'Device collection adapter not calibrated; no command executed'));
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
      result = await collectEvidence({task: args.task, scenario: args.scenario, device: args.device, round: Number(args.round), runRoot: args['run-root']});
      // Unique per-device/round receipts; no existing index or failed run replaced.
      if (!taskValid(args.task) || !/^[A-Za-z0-9-]+$/.test(args.device) || ![1, 2, 3].includes(Number(args.round)) || !isAbsolute(args['run-root'])) throw Error('Unsafe output scope');
      writePrivateReceipt(resolve(args['run-root'], args.task, args.device, `round-${args.round}`, `collection-${Date.now()}.json`), result);
    } else throw Error('Expected collect or verify');
    console.log(JSON.stringify({status: result.status, scope: result.scope, requiredConditions: result.requiredConditions}));
    process.exitCode = statusExitCode(result.status);
  } catch { console.error('Evidence command rejected invalid/private inputs/output; secrets and existing receipts untouched'); process.exitCode = 1; }
}
