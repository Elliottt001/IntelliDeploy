import {createHash} from 'node:crypto';
import {existsSync, lstatSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, isAbsolute, relative, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
export const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const documentPath = 'docs/superpowers/handoffs/mobile-remediation-acceptance-contract.md';
function freeze(value) {
  if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); }
  return value;
}
export function acceptanceContract(version = 'mobile-remediation-v1-candidate', options = {}) {
  const text = readFileSync(resolve(options.repoRoot ?? repositoryRoot, documentPath), 'utf8');
  const contract = JSON.parse(text.match(/```json\n([\s\S]*?)\n```/)[1]);
  if (contract.version !== version) throw new Error('Unknown acceptance contract version');
  return freeze(contract);
}
export function deadlineMs(refreshHz) {
  if (!Number.isFinite(refreshHz) || refreshHz <= 0) throw new Error('Actual refresh rate required');
  return 1000 / refreshHz;
}
export function approvalValid(approval, contractHash, scope) {
  return approval?.status === 'APPROVED' && approval.contractHash === contractHash && approval.scope === scope
    && typeof approval.reviewer === 'string' && approval.reviewer.trim().length > 0
    && typeof approval.at === 'string' && Number.isFinite(Date.parse(approval.at))
    && /^[a-f0-9]{64}$/.test(approval.evidenceHash ?? '');
}
export function checkContract(contract, options = {}) {
  const root = options.repoRoot ?? repositoryRoot;
  const {contractHash, ...body} = contract;
  const changedReferences = [];
  for (const reference of contract.references) {
    const path = resolve(root, reference.path);
    try {
      if (relative(root, path).startsWith('..') || !lstatSync(path).isFile() || lstatSync(path).isSymbolicLink()
        || sha256(readFileSync(path)) !== reference.hash) changedReferences.push(reference.path);
    } catch { changedReferences.push(reference.path); }
  }
  const referenceStatus = changedReferences.length ? 'FAIL' : 'PASS';
  const invalid = sha256(JSON.stringify(body)) !== contractHash || contract.requiredFrames.length !== 26
    || contract.requiredRoutes.length !== 17 || contract.requiredMotions.length !== 98
    || new Set(contract.requiredMotions).size !== 98 || !contract.references.length
    || JSON.stringify(contract.widths) !== '[320,360,375,390,430]';
  const approvals = options.approvals ?? contract.approvals;
  const requiredConditions = ['performance', 'input', 'material', 'motion'].filter(scope => !approvalValid(approvals?.[scope], contractHash, scope)).map(scope => `Human ${scope} approval bound to contractHash`);
  return {status: invalid || referenceStatus === 'FAIL' ? 'FAIL' : requiredConditions.length ? 'REVIEW_REQUIRED' : 'APPROVED',
    referenceStatus, contractHash, changedReferences, requiredConditions, release_ready: false};
}
export function dimensionGate(contract, kind, evidence, approvals = contract.approvals) {
  const result = (status, reason) => ({status, reason, contractHash: contract.contractHash});
  if (!['function', 'visual', 'motion', 'performance', 'stability'].includes(kind)) return result('INVALID', 'Unknown independent dimension');
  if (!evidence || !contract.platforms.includes(evidence.platform)) return result('NOT_RUN', 'Matching native platform evidence required');
  if (kind === 'performance' && (!Number.isFinite(evidence.activityMs) || evidence.activityMs < contract.minimumActivityMs)) return result('NOT_RUN', 'At least ten seconds real activity required');
  const scopes = kind === 'visual' ? ['material'] : kind === 'motion' ? ['motion'] : ['performance', 'input'];
  if (scopes.some(scope => !approvalValid(approvals?.[scope], contract.contractHash, scope))) return result('REVIEW_REQUIRED', 'Human approval missing or stale');
  if (kind === 'performance') {
    const metrics = evidence.metrics;
    if (!metrics || ![evidence.refreshHz, metrics.fps, metrics.p95Ms, metrics.maxMs, metrics.missedDeadlineRatio, metrics.consecutiveLateFrames, metrics.inputP95Ms, metrics.inputMaxMs].every(Number.isFinite)) return result('NOT_RUN', 'Actual presentation and aligned input metrics required');
    const old = contract.legacyThresholds, proposed = contract.proposedThresholds;
    if ((evidence.refreshHz === 60 && (metrics.fps < old.fps60Min || metrics.p95Ms > old.p95MsMax || metrics.maxMs >= old.maxMsExclusive))
      || metrics.missedDeadlineRatio > proposed.missedDeadlineRatioMax || metrics.consecutiveLateFrames > proposed.consecutiveLateFramesMax
      || metrics.inputP95Ms > proposed.inputP95MsMax || metrics.inputMaxMs > proposed.inputMaxMsMax) return result('FAIL', 'Performance/input threshold exceeded');
  }
  return result('READY_FOR_VERIFICATION', 'Prerequisites only; T0.4 must verify raw evidence and matching scope');
}
export function writePrivateReceipt(output, value) {
  if (!isAbsolute(output)) throw new Error('Private absolute output path required');
  for (let path = dirname(output); path !== dirname(path); path = dirname(path)) {
    if (existsSync(path) && lstatSync(path).isSymbolicLink()) throw new Error('Output parent symlink rejected');
  }
  if (existsSync(dirname(output)) && (lstatSync(dirname(output)).mode & 0o077)) throw new Error('Output parent must be private');
  mkdirSync(dirname(output), {recursive: true, mode: 0o700});
  writeFileSync(output, `${JSON.stringify(value, null, 2)}\n`, {mode: 0o600, flag: 'wx'});
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2);
    if (args.length !== 3 || args[0] !== '--check' || args[1] !== '--output') throw new Error('Usage: --check --output ABS_PATH');
    const contract = acceptanceContract();
    const result = {...checkContract(contract), contract};
    writePrivateReceipt(args[2], result);
    console.log(JSON.stringify({status: result.status, referenceStatus: result.referenceStatus, contractHash: result.contractHash}));
    process.exitCode = result.status === 'FAIL' ? 1 : result.status === 'APPROVED' ? 0 : 2;
  } catch { console.error('Contract check rejected invalid inputs/output; existing receipts untouched'); process.exitCode = 1; }
}
