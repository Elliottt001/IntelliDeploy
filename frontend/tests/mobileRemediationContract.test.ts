import {expect, test} from 'vitest';
import {acceptanceContract, checkContract, deadlineMs, dimensionGate} from '../scripts/mobile-remediation-contract.mjs';

import {compileScenarioInput, loadScenarioRegistry, verifyEvidence} from '../scripts/mobile-remediation-evidence.mjs';

test('all 48 task identities are distinct, and integration without scoped evidence stays NOT_RUN', () => {
  const {scenarios, errors} = loadScenarioRegistry();
  expect(errors).toEqual([]);
  expect(scenarios.map((row: {task: string}) => row.task).sort()).toEqual(
    Array.from({length: 48}, (_, i) => `T${Math.floor(i / 6)}.${i % 6 + 1}`),
  );
  const scenario = scenarios.find((row: {task: string}) => row.task === 'T7.6');
  for (const kind of ['function', 'visual', 'motion', 'performance', 'stability']) {
    expect(verifyEvidence(null, {task: 'T7.6', kind})).toMatchObject({status: 'NOT_RUN', release_ready: false});
  }
  for (const platform of ['android', 'ios']) {
    expect(compileScenarioInput({scenario, appId: 'example.offline', platform}))
      .toMatchObject({status: 'NOT_RUN', flow: null, commands: []});
  }
});

test('retains all formal frames, routes, widths and full motion tuples independently', () => {
  const contract = acceptanceContract('mobile-remediation-v1-candidate');
  expect(contract.requiredFrames).toHaveLength(26);
  expect(contract.requiredRoutes).toHaveLength(17);
  expect(contract.requiredMotions).toHaveLength(98);
  expect(contract.widths).toEqual([320, 360, 375, 390, 430]);
});
test('historical strict failures cannot be replaced by a new native contract', () => {
  const contract = acceptanceContract('mobile-remediation-v1-candidate');
  expect(contract.history.formal.filter((row: {status: string}) => row.status === 'FAIL')).toHaveLength(24);
  expect(contract.history.formal.filter((row: {status: string}) => row.status === 'PASS')).toHaveLength(2);
  expect(() => { contract.history.formal[0].status = 'PASS'; }).toThrow();
});
test('uses actual 120Hz deadline, not a 60Hz or rounded-down budget', () => {
  expect(deadlineMs(120)).toBeCloseTo(8.333333333333334, 12);
  expect(() => deadlineMs(0)).toThrow();
});
test('Web PASS cannot substitute for native visual evidence', () => {
  expect(dimensionGate(acceptanceContract('mobile-remediation-v1-candidate'), 'visual', {platform: 'web', status: 'PASS'}).status).toBe('NOT_RUN');
});
test('missing human material/contract review cannot yield PASS', () => {
  expect(dimensionGate(acceptanceContract('mobile-remediation-v1-candidate'), 'visual', {platform: 'ios'}).status).toBe('REVIEW_REQUIRED');
});
test('activity shorter than ten seconds cannot consume performance gates', () => {
  expect(dimensionGate(acceptanceContract('mobile-remediation-v1-candidate'), 'performance', {platform: 'android', activityMs: 9999}).status).toBe('NOT_RUN');
});
test('unapproved version is a review-required result even with intact historical bytes', () => {
  const result = checkContract(acceptanceContract('mobile-remediation-v1-candidate'));
  expect(result.referenceStatus).toBe('PASS');
  expect(result.status).toBe('REVIEW_REQUIRED');
  expect(result.requiredConditions.length).toBeGreaterThan(0);
});
