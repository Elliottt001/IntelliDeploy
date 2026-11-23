import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {acceptanceContract, checkContract, repositoryRoot, sha256, writePrivateReceipt} from './mobile-remediation-contract.mjs';
import {motionRecipe, motionSourceKey, productMotionRecipe} from '../design/runtime/motionRecipes.ts';
import {sourceMotions, sourceMotionFrameIds} from '../design/sourceMotionEvidence.ts';
import {mobileDesignSource} from '../design/mobileEvidence.ts';
import {jobSourceFrame} from '../features/chatbot/jobSourceFrames.ts';
import {getBottomNavTarget} from '../features/navigation/mobileNavigation.ts';
import {shouldStartSourceTransition} from '../features/navigation/sourceMotionPolicy.ts';

const guid = value => value ? `${value.sessionID}:${value.localID}` : null;
const jobKinds = ['greeting', 'submitting', 'queued', 'thinking', 'clarifying', 'retrieving', 'implementing', 'building', 'validating', 'deploying', 'verifying_live', 'succeeded', 'waiting_user', 'paused_quota', 'failed', 'cancelled', 'working'];
const homeCards = {'268:22904': 'store', '268:23238': 'products', '268:23572': 'community', '268:23906': 'profile'};
const homeFrames = new Set(['270:26263', '188:16287', '188:16759', '266:21147', ...Object.keys(homeCards)]);
function businessBehavior(motion, frame, isJob) {
  const target = motion.targetNodeId;
  if (motion.nodeId === '280:26962' && target === '380:147') return 'PRODUCT_FOLDER_OPEN';
  if (motion.nodeId === '380:196' && target === '168:6299') return 'PRODUCT_FOLDER_CLOSE';
  if (motion.nodeId === '825:5887' && target === '825:6452') return 'COMMUNITY_RAIL_NEXT';
  if (motion.nodeId === '825:6488' && target === '168:6358') return 'COMMUNITY_RAIL_PREVIOUS';
  if (homeFrames.has(frame) && homeCards[target]) return `HOME_CARD_EXPAND:${homeCards[target]}`;
  if (homeFrames.has(frame) && target === '188:16287') return 'HOME_AVATAR_FOCUS';
  if (homeFrames.has(frame) && target === '188:16759') return 'HOME_WORDCLOUD_PRESS';
  if (homeFrames.has(frame) && target === '266:21147') return 'HOME_STATE_RESET';
  if (motion.event === 'AFTER_TIMEOUT') return isJob ? 'PROTOTYPE_JOB_VISUAL_DEMO' : 'CONTROL_VISUAL_FOLLOWUP';
  if (motion.navigation === 'SWAP_STATE') return 'CONTROL_VISUAL_STATE';
  if (homeFrames.has(target)) return 'RETURN_HOME';
  const route = {'168:6299': 'products', '168:6358': 'community', '270:26597': 'store', '825:6804': 'store', '845:3479': 'chatbot'}[target];
  return route ? `NAVIGATE:${route}` : 'SOURCE_FRAME_TRANSITION';
}
export function buildMotionLedger(options = {}) {
  const root = options.repoRoot ?? repositoryRoot;
  const contract = acceptanceContract(undefined, {repoRoot: root});
  const contractCheck = checkContract(contract, {repoRoot: root});
  const motions = options.motions ?? sourceMotions;
  const designRoot = options.designRoot ?? mobileDesignSource;
  const bytes = readFileSync(resolve(designRoot, 'design-data/document.kiwi.json'));
  const nodes = new Map(JSON.parse(bytes).nodeChanges.map(node => [guid(node.guid), node]));
  const frames = new Set(sourceMotionFrameIds);
  const errors = [];
  if (contractCheck.referenceStatus !== 'PASS' || contractCheck.status === 'FAIL') errors.push('Historical/source contract integrity failed');
  const keys = motions.map(motionSourceKey);
  if (JSON.stringify([...keys].sort()) !== JSON.stringify([...contract.requiredMotions].sort()) || new Set(keys).size !== 98) errors.push('Exact98 tuple coverage required');
  if (JSON.stringify(sourceMotionFrameIds) !== JSON.stringify(contract.requiredFrames)) errors.push('Formal26 frame set mismatch');
  const rows = motions.map(motion => {
    let node = nodes.get(motion.nodeId.split('/')[0]);
    const ancestors = [], seen = new Set();
    let frame = null, symbol = false;
    while (node && !seen.has(guid(node.guid))) {
      const id = guid(node.guid);
      seen.add(id);
      ancestors.push({nodeId: id, name: node.name ?? null, type: node.type});
      if (frames.has(id)) { frame = id; break; }
      if (node.type === 'SYMBOL') symbol = true;
      node = nodes.get(guid(node.parentIndex?.guid));
    }
    const sourceScope = frame ? 'FORMAL_FRAME' : symbol ? 'INTERNAL_SYMBOL' : 'UNKNOWN';
    if (sourceScope === 'UNKNOWN') errors.push(`Unresolved source ancestor:${motion.nodeId}`);
    const target = motion.targetNodeId;
    const canonicalMapping = target === '164:6118' && motion.navigation === 'NAVIGATE' && motion.event === 'ON_CLICK'
      ? {rawTarget: target, canonicalTarget: '/chatbot', scope: 'T1.3', approval: 'USER_EXPLICIT_2026-11-22'} : null;
    const unresolved = target === null || ['164:6118', '168:6258', '270:25363'].includes(target) || !nodes.has(target);
    const isJob = frame && frame.startsWith('8') && ['845', '846', '849', '852'].includes(frame.split(':')[0]);
    const isPrototype = motion.event === 'AFTER_TIMEOUT';
    const canonicalBehavior = canonicalMapping ? 'NAVIGATE:chatbot' : unresolved ? 'UNRESOLVED' : businessBehavior(motion, frame, isJob);
    const currentControlPress = motion.nodeId === '248:20538' || motion.navigation === 'SWAP_STATE';
    const touchTrigger = motion.event === 'ON_HOVER' ? null : motion.event === 'ON_CLICK' ? 'PRESS' : motion.event === 'ON_PRESS' ? 'PRESS_IN' : motion.event === 'DRAG' ? 'DRAG' : null;
    const recipe = motionRecipe(motion);
    if (Boolean(productMotionRecipe(motion, 'prototype-timer', 'before', 'after')) !== shouldStartSourceTransition(motion, 'prototype-timer', 'before', 'after')) errors.push('Product timer policy mismatch');
    const jobStates = isJob ? jobKinds.filter(kind => jobSourceFrame(kind, false) === frame || jobSourceFrame(kind, true) === frame) : [];
    return {...motion, sourceKey: motionSourceKey(motion), frame, sourceScope, ancestors, canonicalBehavior, canonicalMapping,
      touchTrigger, touchStatus: motion.event === 'ON_HOVER' || isPrototype ? 'REVIEW_REQUIRED' : 'SOURCE_TRIGGER_ONLY',
      touchCandidate: currentControlPress && motion.event === 'ON_HOVER' ? 'Existing SourceAnimatedControl press-in/out; per-tuple approval still required' : null,
      recipeKey: recipe.key, sourceStatus: sourceScope === 'UNKNOWN' ? 'INVALID' : 'READ_CONFIRMED',
      runtimeStatus: unresolved || motion.event === 'ON_HOVER' || isPrototype ? 'REVIEW_REQUIRED' : 'NOT_RUN',
      productTrigger: isJob && isPrototype ? 'REAL_SERVER_JOB_EVENT_ONLY' : touchTrigger,
      drivesJobCompletion: false, prototypeDelayPurpose: 'DESIGN_DEMO_TIMING_NOT_JOB_SUCCESS',
      jobStates, routeCandidates: frame && target && frames.has(target) ? Object.fromEntries(['home', 'store', 'community', 'products'].map(key => [key, getBottomNavTarget(key)])) : null};
  });
  const recipes = motions.map(motionRecipe);
  const sourceStatus = errors.length ? 'INVALID' : 'PASS';
  const policyPaths = ['frontend/features/navigation/mobileNavigation.ts', 'frontend/features/navigation/sourceMotionPolicy.ts', 'frontend/features/chatbot/jobSourceFrames.ts'];
  return {scopeVersion: 'mobile-remediation-motion-v1', contractHash: contract.contractHash,
    sourceStatus, status: errors.length ? 'INVALID' : 'REVIEW_REQUIRED', rows, recipes, errors,
    designHashes: {kiwi: sha256(bytes), fig: sha256(readFileSync(resolve(designRoot, 'original/IntelliDeploy.fig')))},
    inputHashes: Object.fromEntries(['frontend/design/sourceMotionEvidence.ts', ...policyPaths].map(path => [path, sha256(readFileSync(resolve(root, path)))])),
    requiredConditions: ['Per-tuple design/business approval for hover, prototype and unresolved target semantics', 'Matching native action/trajectory evidence', 'Approved acceptance contract before runtime consumption'],
    release_ready: false};
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2);
    if (args.length !== 3 || args[0] !== '--check' || args[1] !== '--output') throw new Error('Usage: --check --output ABS_PATH');
    const ledger = buildMotionLedger();
    writePrivateReceipt(args[2], ledger);
    console.log(JSON.stringify({status: ledger.status, sourceStatus: ledger.sourceStatus, tuples: ledger.rows.length, recipes: ledger.recipes.length}));
    process.exitCode = ledger.status === 'INVALID' ? 1 : 2;
  } catch { console.error('Motion ledger rejected missing/invalid source or output; existing receipts untouched'); process.exitCode = 1; }
}
