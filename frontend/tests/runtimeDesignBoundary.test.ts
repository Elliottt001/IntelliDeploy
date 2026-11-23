import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { expect, test } from 'vitest';
import { glassEvidence } from '../design/glassEvidence';
import { homeRenderEvidence } from '../design/homeRenderEvidence';
import { sourceShellNode } from '../components/mobile/glass/sourceShellNode';
import { sourceMotions, sourceMotionFrameIds } from '../design/sourceMotionEvidence';
import { motionSourceKey } from '../design/runtime/motionRecipes';
import { mobileDesignSource } from '../design/mobileEvidence';
import { geometryManifest } from '../design/runtime/geometryManifest';

const shellId = '845:3524';
const original = glassEvidence[shellId];
const hash = (s: Buffer | string) => createHash('sha256').update(s).digest('hex');
const auditFields = new Set(['rawPayload', 'rawFields', 'rawPaint']);
const withoutAudit = (value: unknown) => JSON.parse(JSON.stringify(value, (key, entry) => auditFields.has(key) ? undefined : entry));

test('ordinary suggestion shell keeps its scene identity without transporting audit payload', () => {
  const first = sourceShellNode(original, shellId);
  expect(sourceShellNode(original, shellId)).toBe(first);
  const child = first.children[0];
  expect(child.sourceNodeId).toBe(shellId);
  expect(child.size).toEqual({x: 197, y: 35});
  expect(child.effects).toEqual(withoutAudit(original.effects));
  expect(child.geometry[0].path).toBe(original.paths?.[0]?.path);
  const moved = sourceShellNode(original, shellId, 'matrix(1 0 0 1 9 12)');
  expect(moved.children[0].transform).toMatchObject({m02: 9, m12: 12});
  expect(sourceShellNode(original, shellId, 'matrix(1 0 0 1 9 12)')).toBe(moved);
  expect(sourceShellNode(original, shellId)).toBe(first);
});

test('HomeArtwork consumes a representative runtime-only slice instead of the full source archive', () => {
  const src = readFileSync(resolve('features/home/HomeArtwork.tsx'), 'utf8');
  expect(src).not.toMatch(/from\s+['"][^'"]*\/homeRenderEvidence['"]/);
  expect(src).toMatch(/from\s+['"][^'"]*\/runtime\/geometryManifest['"]/);
});

test('offline audit retains the exact motion tuples and 26 source frames', () => {
  expect(new Set(sourceMotions.map(motionSourceKey)).size).toBe(98);
  expect(new Set(sourceMotionFrameIds).size).toBe(26);
  expect(hash(readFileSync(resolve('design/sourceMotionEvidence.ts')))).toBe('bbf0028c032eb5302264955b68e7145524cfc946023274e6145c7049a50a96e4');
});


const kiwiHash = '378b0b88b0e2a5fa420f0178c830f25186b787efc5c1b9d77064aab505ff334e';
const assetManifest = readFileSync(resolve('design/generated/mobileAssetManifest.ts'), 'utf8');
const firstAssetKey = (nodeId: string) => new RegExp(`"(${nodeId}:\\d+)": \\{ nodeId: "${nodeId}"`).exec(assetManifest)?.[1];
const cardKeys = ['store', 'products', 'community', 'profile'] as const;
const closedRoot: Record<string, string> = {products: '270:26431', profile: '270:26504'};

test('runtime artwork retains exact draw order, paths, paint, effects and asset placement, without raw evidence', () => {
  for (const key of cardKeys) {
    const {geometry, nodeTransform, surfaceNodeId} = homeRenderEvidence.cards[key];
    const row = geometryManifest[key];
    expect(row).toMatchObject({sourceHash: kiwiHash, geometryAssetId: surfaceNodeId});
    expect(row.tokens.geometry).toEqual(withoutAudit(geometry));
    expect(row.tokens.nodeTransform).toEqual(nodeTransform);
    const expanded = homeRenderEvidence.homeStates.find(state => state.card === key)!.expandedNodeId;
    for (const [sourceId, rendered] of [[closedRoot[key], row.tokens.closedImages], [expanded, row.tokens.expandedImages]] as const) {
      expect(rendered).toEqual(homeRenderEvidence.images.filter(image => image.rootId === sourceId)
        .map(({rootId, hash, assetNodeId, ...paint}) => ({...paint, assetId: firstAssetKey(assetNodeId)})));
      expect(rendered.every(image => image.assetId)).toBe(true);
    }
  }
  expect(geometryManifest.store.tokens.fold).toEqual(withoutAudit({geometry: homeRenderEvidence.storeFold.geometry, nodeTransform: homeRenderEvidence.storeFold.nodeTransform}));
  expect(geometryManifest.community.tokens.decorations).toEqual(homeRenderEvidence.decorations.community.map(({geometry, nodeTransform, surfaceNodeId, size}) => withoutAudit({geometry, nodeTransform, surfaceNodeId, size})));
  expect(JSON.stringify(homeRenderEvidence)).toContain('"rawPayload"');
  expect(JSON.stringify(geometryManifest)).not.toMatch(/"(?:rawFields|rawPayload|rawPaint)":/);
  expect(new Set(Object.values(geometryManifest).map(row => row.revision)).size).toBe(5);
  for (const row of Object.values(geometryManifest)) {
    expect(Number.isSafeInteger(row.revision)).toBe(true);
    expect(row.revision.toString(16).padStart(12, '0')).toBe(hash(JSON.stringify([row.geometryAssetId, row.tokens])).slice(0, 12));
  }
});

test('the separate focus representative keeps its source effects and does not use ordinary suggestion geometry', () => {
  const focus = glassEvidence['270:26624'];
  const child = sourceShellNode(focus, '270:26624').children[0];
  expect(child.effects).toBe(focus.effects);
  expect(child.geometry[0].path).toBe(focus.paths?.[0]?.path);
});

const compiler = resolve('scripts/compile-mobile-runtime-design.mjs');
const designRoot = process.env.INTELLIDEPLOY_FIGMA_SOURCE ?? mobileDesignSource;
test.skipIf(!existsSync(join(designRoot, 'original/IntelliDeploy.fig')))('compiled runtime bytes are reproducible from the locked pair of design files', () => {
  const result = spawnSync(process.execPath, [compiler, '--design-root', designRoot, '--check'], {encoding: 'utf8'});
  expect(result.status, result.stderr).toBe(0);
  expect(hash(readFileSync(join(designRoot, 'design-data/document.kiwi.json')))).toBe(kiwiHash);
});

test('the compiler rejects an unknown ID before replacing existing output', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mobile-runtime-geometry-'));
  try {
    const output = join(dir, 'geometry.ts');
    writeFileSync(output, 'keep previous bytes');
    const result = spawnSync(process.execPath, [compiler, '--id', 'missing', '--output', output], {encoding: 'utf8'});
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Unknown or duplicate runtime geometry id');
    expect(readFileSync(output, 'utf8')).toBe('keep previous bytes');
  } finally {
    rmSync(dir, {recursive: true});
  }
});
