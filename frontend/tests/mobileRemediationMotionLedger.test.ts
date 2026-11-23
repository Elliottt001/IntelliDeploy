import {expect, test} from 'vitest';
import {sourceMotions, getSourceMotion} from '../design/sourceMotionEvidence';
import {motionRecipe, productMotionRecipe} from '../design/runtime/motionRecipes';
import {sampleSourceEasing} from '../features/navigation/sourceMotionPolicy';
import {buildMotionLedger} from '../scripts/mobile-remediation-motion-ledger.mjs';

test('retains all 98 complete tuples and two nodes sharing an interactionId', () => {
  const ledger = buildMotionLedger();
  expect(ledger.rows).toHaveLength(98);
  expect(new Set(ledger.rows.map((row: {sourceKey: string}) => row.sourceKey)).size).toBe(98);
  expect(ledger.rows).toEqual(expect.arrayContaining([
    expect.objectContaining({nodeId: '188:16337', interactionId: '180:14868'}),
    expect.objectContaining({nodeId: '188:16805', interactionId: '180:14868'}),
  ]));
});
test('null scroll targets and unapproved nonformal targets remain unresolved, not guessed', () => {
  const ledger = buildMotionLedger();
  const unresolved = ledger.rows.filter((row: {targetNodeId: string | null}) => row.targetNodeId === null || ['168:6258', '270:25363'].includes(row.targetNodeId));
  expect(unresolved.length).toBeGreaterThan(2);
  expect(unresolved.every((row: {canonicalBehavior: string; runtimeStatus: string}) => row.canonicalBehavior === 'UNRESOLVED' && row.runtimeStatus === 'REVIEW_REQUIRED')).toBe(true);
});
test('records the approved raw chatbot mapping without approving native motion or other task scopes', () => {
  const ledger = buildMotionLedger();
  const rows = ledger.rows.filter((row: {targetNodeId: string | null}) => row.targetNodeId === '164:6118');
  expect(rows.map((row: {nodeId: string}) => row.nodeId)).toEqual([
    '188:16337', '188:16805', '266:21193', '268:22950', '268:23284', '268:23618', '268:23952',
  ]);
  for (const row of rows) {
    expect(row).toMatchObject({canonicalBehavior: 'NAVIGATE:chatbot', targetNodeId: '164:6118',
      canonicalMapping: {rawTarget: '164:6118', canonicalTarget: '/chatbot', scope: 'T1.3', approval: 'USER_EXPLICIT_2026-11-22'},
      runtimeStatus: 'REVIEW_REQUIRED', drivesJobCompletion: false});
    expect(JSON.parse(row.sourceKey)[4]).toBe('164:6118');
  }
  expect(ledger.rows.filter((row: {targetNodeId: string | null}) => row.targetNodeId !== '164:6118')
    .every((row: {canonicalMapping: unknown}) => row.canonicalMapping === null)).toBe(true);
  expect(ledger.status).toBe('REVIEW_REQUIRED');
  expect(ledger.release_ready).toBe(false);
});
test('internal symbol records are traced independently from formal frame ancestors', () => {
  expect(buildMotionLedger().rows).toEqual(expect.arrayContaining([
    expect.objectContaining({nodeId: '248:20538', frame: null, sourceScope: 'INTERNAL_SYMBOL'}),
    expect.objectContaining({nodeId: '266:21480', frame: '266:21147', sourceScope: 'FORMAL_FRAME'}),
  ]));
});
test('a real recipe retains exact spring tuple and numerical overshoot, not generic clamp', () => {
  const source = getSourceMotion('266:21480', 'ON_HOVER', '248:20537')!;
  const recipe = motionRecipe(source);
  expect(recipe.durationMs).toBe(1287.339210510254);
  expect(recipe.delayMs).toBe(0);
  expect(recipe.curve).toEqual({type: 'CUSTOM_SPRING', values: [1, 145, 11.399999618530273, 0]});
  expect(sampleSourceEasing({...source, durationMs: recipe.durationMs, easingType: recipe.curve.type, easingFunction: recipe.curve.values}, .25)).toBeCloseTo(1.1776099371172466, 6);
});
test('prototype timer cannot drive product Job progression, while real state changes consume the recipe', () => {
  const motion = getSourceMotion('846:3544', 'AFTER_TIMEOUT', '849:3608')!;
  expect(productMotionRecipe(motion, 'prototype-timer', 'submitting', 'succeeded')).toBeNull();
  expect(productMotionRecipe(motion, 'snapshot', 'queued', 'queued')).toBeNull();
  expect(productMotionRecipe(motion, 'snapshot', 'submitting', 'queued')?.delayMs).toBe(300.00001192092896);
});
test('no missing tuple or duplicate tuple can certify source coverage', () => {
  expect(buildMotionLedger({motions: sourceMotions.slice(1)}).sourceStatus).toBe('INVALID');
  expect(buildMotionLedger({motions: [...sourceMotions.slice(1), sourceMotions[1]]}).sourceStatus).toBe('INVALID');
});
test('known business state consumers retain distinct semantic mappings instead of generic navigation', () => {
  expect(buildMotionLedger().rows).toEqual(expect.arrayContaining([
    expect.objectContaining({nodeId: '280:26962', canonicalBehavior: 'PRODUCT_FOLDER_OPEN'}),
    expect.objectContaining({nodeId: '380:196', canonicalBehavior: 'PRODUCT_FOLDER_CLOSE'}),
    expect.objectContaining({nodeId: '825:5887', canonicalBehavior: 'COMMUNITY_RAIL_NEXT'}),
    expect.objectContaining({nodeId: '266:21248', canonicalBehavior: 'HOME_CARD_EXPAND:store'}),
  ]));
});
