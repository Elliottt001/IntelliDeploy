// @vitest-environment happy-dom
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { act, createElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, expect, test, vi } from 'vitest';

const { PNG } = createRequire(import.meta.url)('pngjs') as {
  PNG: {
    sync: {
      read(bytes: Buffer): { data: Buffer; height: number; width: number };
    };
  };
};

const invalidation = vi.hoisted(() => ({ contentCommitted: vi.fn() }));

vi.mock('react-native', async () => {
  const web = await vi.importActual<any>('react-native-web');
  return {
    ...web,
    Platform: { OS: 'web' },
    useWindowDimensions: () => ({ width: 375, height: 812, scale: 3, fontScale: 1 }),
  };
});
vi.mock('react-native-svg', () => {
  const component = (tag: string, kind: string) => ({ children, testID, ...props }: any) =>
    createElement(tag, { ...props, 'data-kind': kind, 'data-testid': testID }, children);
  return {
    ClipPath: component('span', 'ClipPath'),
    Defs: component('span', 'Defs'),
    FeGaussianBlur: component('span', 'FeGaussianBlur'),
    Filter: component('span', 'Filter'),
    G: component('span', 'G'),
    Image: component('img', 'SvgImage'),
    LinearGradient: component('span', 'LinearGradient'),
    Path: component('span', 'Path'),
    Rect: component('span', 'Rect'),
    Stop: component('span', 'Stop'),
    default: component('div', 'Svg'),
  };
});
vi.mock('../components/mobile/sourceRouteShared', () => ({
  SourceRouteNode: ({ children }: any) => createElement('div', null, children),
}));
vi.mock('../components/mobile/glass/LiveGlassBackdrop', () => ({
  LiveGlassBackdrop: ({ children, underlay }: any) => createElement('div', null, underlay, children),
}));
vi.mock('../components/mobile/glass/useBackdropInvalidation.native', () => ({
  useBackdropInvalidation: () => invalidation,
}));

import { AppBackground } from '../components/mobile/AppBackground.native';
import { MobileBackdrop } from '../components/mobile/MobileBackdrop';

type Props = Record<string, unknown> & { children?: ReactNode };
const roots = new Set<Root>();

afterEach(() => {
  act(() => roots.forEach((root) => root.unmount()));
  roots.clear();
  document.body.innerHTML = '';
  invalidation.contentCommitted.mockClear();
});

function walk(node: ReactNode, visit: (element: ReactElement) => void) {
  if (!isValidElement(node)) return;
  if (typeof node.type === 'function') {
    walk((node.type as (props: unknown) => ReactNode)(node.props), visit);
    return;
  }
  visit(node);
  const children = (node.props as Props).children;
  if (Array.isArray(children)) children.forEach((child) => walk(child, visit));
  else walk(children, visit);
}

const sha256 = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');

test('default atmosphere is a deterministic alpha asset with no runtime filter', async () => {
  const tree = MobileBackdrop({ width: 430, height: 900 });
  const kinds: string[] = [];
  let imageProps: Props | null = null;
  walk(tree, (element) => {
    const kind = (element.props as Props)['data-kind'];
    if (typeof kind === 'string') kinds.push(kind);
    if (kind === 'SvgImage') imageProps = element.props as Props;
  });

  expect(kinds.filter((kind) => kind === 'Filter' || kind === 'FeGaussianBlur')).toEqual([]);
  expect(kinds.filter((kind) => kind === 'SvgImage')).toHaveLength(1);
  expect(imageProps).toMatchObject({
    height: 563.6666666666666,
    width: 363.3333333333333,
    x: 29.5,
    y: 126.66666666666666,
  });

  const assetPath = join(import.meta.dirname, '../assets/mobile/performance/atmosphere.png');
  const provenancePath = join(import.meta.dirname, '../assets/mobile/performance/atmosphere.provenance.json');
  const asset = readFileSync(assetPath);
  const provenance = JSON.parse(readFileSync(provenancePath, 'utf8'));
  const png = PNG.sync.read(asset);

  expect(provenance).toMatchObject({
    alpha: true,
    artifactHash: sha256(asset),
    colorSpace: 'sRGB',
    scale: 3,
    sourceHash: expect.stringMatching(/^[a-f0-9]{64}$/),
    sourceNodeIds: expect.arrayContaining(['270:26264', '270:26265', '270:26266']),
    targets: [{ scale: 1 }, { scale: 2 }, { scale: 3 }],
  });
  expect([png.width, png.height]).toEqual([provenance.pixelSize.width, provenance.pixelSize.height]);

  const edgeIndexes = new Set<number>();
  for (let x = 0; x < png.width; x += 1) {
    edgeIndexes.add(x);
    edgeIndexes.add((png.height - 1) * png.width + x);
  }
  for (let y = 0; y < png.height; y += 1) {
    edgeIndexes.add(y * png.width);
    edgeIndexes.add(y * png.width + png.width - 1);
  }
  for (const pixel of edgeIndexes) {
    expect([...png.data.subarray(pixel * 4, pixel * 4 + 4)]).toEqual([0, 0, 0, 0]);
  }

  const output = mkdtempSync(join(tmpdir(), 'intellideploy-atmosphere-'));
  const generatedAsset = join(output, 'atmosphere.png');
  const generatedProvenance = join(output, 'atmosphere.provenance.json');
  execFileSync(process.execPath, [
    join(import.meta.dirname, '../scripts/prepare-mobile-decorations.mjs'),
    '--output', generatedAsset,
    '--provenance', generatedProvenance,
  ]);
  expect(sha256(readFileSync(generatedAsset))).toBe(sha256(asset));

  const modulePath = '../design/runtime/' + 'decorativeAssets.ts';
  const { decorativeAssets } = await import(/* @vite-ignore */ modulePath);
  expect(decorativeAssets.atmosphere).toMatchObject({
    scale: 3,
    sourceHash: provenance.sourceHash,
    sourceNodeIds: provenance.sourceNodeIds,
    size: provenance.logicalSize,
  });
});

test('live content updates above the static native decoration', () => {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  roots.add(root);

  act(() => root.render(createElement(AppBackground, null, createElement('span', null, 'first'))));
  const decoration = host.querySelector('[data-testid="mobile-static-atmosphere"]');
  expect(decoration).not.toBeNull();
  expect(host.textContent).toContain('first');

  act(() => root.render(createElement(AppBackground, null, createElement('span', null, 'second'))));
  expect(host.querySelector('[data-testid="mobile-static-atmosphere"]')).toBe(decoration);
  expect(host.textContent).toContain('second');
  expect(host.textContent).not.toContain('first');
});
