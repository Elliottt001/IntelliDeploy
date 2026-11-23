import { Children, isValidElement, type ReactElement, type ReactNode } from 'react';
import { expect, test, vi } from 'vitest';

vi.mock('react-native', () => ({
  Platform: {
    OS: 'web',
    select: (options: Record<string, unknown>) => options.web ?? options.default,
  },
  StyleSheet: { create: <T,>(styles: T) => styles },
  Text: 'Text',
  View: 'View',
}));
vi.mock('react-native-svg', () => ({
  Defs: 'Defs',
  LinearGradient: 'SvgLinearGradient',
  Path: 'Path',
  Stop: 'Stop',
  default: 'Svg',
}));

import { BrandHeader } from '../components/mobile/BrandHeader';
import { FigmaText, type FigmaTextEvidence } from '../components/mobile/FigmaText';
import { figmaComponentEvidence } from '../design/figmaComponentEvidence';

type Props = Record<string, unknown> & { children?: ReactNode };

function propsOf(element: ReactElement): Props {
  return element.props as Props;
}

function walk(node: ReactNode, visit: (element: ReactElement) => void) {
  if (!isValidElement(node)) {
    return;
  }
  if (typeof node.type === 'function') {
    walk((node.type as (props: unknown) => ReactNode)(node.props), visit);
    return;
  }
  visit(node);
  Children.forEach(propsOf(node).children, (child) => walk(child, visit));
}

test('a long multilingual header uses scalable native text and no glyph paths', () => {
  const title = 'IntelliDeploy 超长部署标题 🚀 مرحبا';
  const subtitle = '跨平台 subtitle with emoji ✅';
  const header = BrandHeader({ title, subtitle });
  const nativeLabels: ReactElement[] = [];
  let ordinaryTextPathCount = 0;

  walk(header, (element) => {
    if (element.type === 'Text') {
      nativeLabels.push(element);
      const children = propsOf(element).children;
      if (children === title || children === subtitle) {
        walk(children, (child) => {
          if (child.type === 'Path') ordinaryTextPathCount += 1;
        });
      }
    }
  });

  expect(nativeLabels.map((label) => propsOf(label).children)).toEqual([title, subtitle]);
  expect(nativeLabels.map((label) => propsOf(label).allowFontScaling)).toEqual([true, true]);
  expect(nativeLabels.map((label) => propsOf(label).numberOfLines)).toEqual([0, 0]);
  expect(ordinaryTextPathCount).toBe(0);
});

test('the custom title has one accessible reading while its brand vector is hidden', () => {
  const title = '唯一朗读标题';
  const header = BrandHeader({ title, subtitle: '辅助说明' });
  let titleAnnouncements = 0;
  let hiddenBrandVectors = 0;

  walk(header, (element) => {
    const props = propsOf(element);
    if (props.accessibilityLabel === title) titleAnnouncements += 1;
    if (element.type === 'Text' && props.children === title && props.accessibilityElementsHidden !== true) {
      titleAnnouncements += 1;
    }
    if (element.type === 'Svg' && (props.accessibilityElementsHidden === true || props['aria-hidden'] === true)) hiddenBrandVectors += 1;
  });

  expect(titleAnnouncements).toBe(1);
  expect(hiddenBrandVectors).toBe(1);
});

test('the default fixed brand mark retains every audited vector path', () => {
  const header = BrandHeader({});
  const paths: string[] = [];

  walk(header, (element) => {
    if (element.type === 'Path' && typeof propsOf(element).d === 'string') {
      paths.push(propsOf(element).d as string);
    }
  });

  expect(paths).toEqual(figmaComponentEvidence.brandMark.geometry.map((layer) => layer.path));
});

test('glyph rendering remains an explicit audit oracle instead of an ordinary label', () => {
  const evidence: FigmaTextEvidence = {
    sourceNodeId: '1:2',
    characters: 'BRAND',
    size: { x: 20, y: 8 },
    glyphs: [{ path: 'M0 0 L1 0 L1 1 Z', position: { x: 0, y: 8 }, fontSize: 8, fill: '#000000', opacity: 1 }],
  };
  const oracle = FigmaText({ evidence });

  expect(propsOf(oracle)['data-figma-text-purpose']).toBe('audit-oracle');
  expect(propsOf(oracle).accessibilityLabel).toBe('BRAND');
});
