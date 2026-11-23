// @vitest-environment happy-dom
import {
  act,
  createElement,
  forwardRef,
  memo,
  useImperativeHandle,
  useState,
  type ReactNode,
} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, beforeEach, expect, test, vi} from 'vitest';

const fixture = vi.hoisted(() => ({
  flatListProps: null as any,
  imageRenders: new Map<string, number>(),
  scrollToIndex: vi.fn(),
  scrollToOffset: vi.fn(),
}));

vi.mock('react-native', async () => {
  const web = await vi.importActual<any>('react-native-web');
  const View = ({children, testID, ...props}: any) =>
    createElement('div', {...props, 'data-testid': testID}, children);
  const FlatList = forwardRef((props: any, ref) => {
    fixture.flatListProps = props;
    useImperativeHandle(ref, () => ({
      scrollToIndex: fixture.scrollToIndex,
      scrollToOffset: fixture.scrollToOffset,
    }));
    return createElement(
      'div',
      {'data-testid': props.testID},
      props.data.map((item: any, index: number) =>
        createElement('div', {key: props.keyExtractor(item, index)}, props.renderItem({item, index})),
      ),
    );
  });
  return {
    ...web,
    FlatList,
    Image: memo(({accessibilityLabel, testID}: any) => {
      const key = accessibilityLabel ?? testID ?? 'image';
      fixture.imageRenders.set(key, (fixture.imageRenders.get(key) ?? 0) + 1);
      return createElement('span', {'aria-label': accessibilityLabel, 'data-testid': testID});
    }),
    Platform: {OS: 'ios', select: (values: Record<string, unknown>) => values.ios ?? values.default},
    ScrollView: ({children, testID, ...props}: any) =>
      createElement('div', {...props, 'data-testid': testID}, children),
    View,
  };
});
vi.mock('../components/mobile/glass/SourceGlassSurface', () => ({
  SourceGlassSurface: () => null,
}));
vi.mock('../design/generated/mobileAssetManifest', () => ({
  mobileAssets: {'845:3522:114': {source: 1}},
}));

import {PublicationCarousel} from '../features/store/PublicationCarousel';
import {
  toStoreCard,
  type Publication,
  type StoreCard,
} from '../features/store/publicationViewModel';

const roots = new Set<Root>();
const noop = () => undefined;

const publication = (id: string, name = id.toUpperCase()): Publication => ({
  id,
  app_id: `app-${id}`,
  instance_id: `instance-${id}`,
  version_id: `version-${id}`,
  name,
  summary: `summary-${id}`,
  features: [],
  creator: `creator-${id}`,
  preview_url: `https://local.invalid/${id}.png`,
  url: null,
  available: true,
  payer_policy: 'VISITOR',
  sponsor_period: 'DAY',
  sponsor_limit_units: 100,
  copy_url: `/copy/${id}`,
  updated_at: '2026-11-20T00:00:00Z',
});

const cards = ['a', 'b', 'c'].map((id) => toStoreCard(publication(id)));

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  fixture.flatListProps = null;
  fixture.imageRenders.clear();
  fixture.scrollToIndex.mockReset();
  fixture.scrollToOffset.mockReset();
});

afterEach(() => {
  act(() => roots.forEach((root) => root.unmount()));
  roots.clear();
  document.body.innerHTML = '';
});

function mount(node: ReactNode) {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  roots.add(root);
  act(() => root.render(node));
  return {host, root};
}

const carousel = (overrides: Partial<React.ComponentProps<typeof PublicationCarousel>> = {}) =>
  createElement(PublicationCarousel, {
    availableWidth: 375,
    favoriteBusyId: null,
    favoriteIds: new Set<string>(),
    items: cards,
    onFavorite: noop,
    onOpen: noop,
    onSelect: noop,
    selectedId: 'a',
    ...overrides,
  });

test('store cards reuse the same model for an unchanged id and content revision', () => {
  const first = toStoreCard(publication('a'));
  const unchanged = toStoreCard(publication('a'), first);
  const changed = toStoreCard(publication('a', 'Renamed'), first);

  expect(unchanged).toBe(first);
  expect(changed).not.toBe(first);
  expect(changed.contentRevision).not.toBe(first.contentRevision);
});

test('favorite state only recommits the affected card and leaves rear artwork stable', () => {
  const {root} = mount(carousel());
  fixture.imageRenders.clear();

  act(() => root.render(carousel({favoriteIds: new Set(['b'])})));

  expect(fixture.imageRenders.get('B预览')).toBe(1);
  expect(fixture.imageRenders.get('A预览') ?? 0).toBe(0);
  expect(fixture.imageRenders.get('C预览') ?? 0).toBe(0);
  expect(fixture.imageRenders.get('B相邻卡片预览') ?? 0).toBe(0);
  expect(fixture.imageRenders.get('C相邻卡片预览') ?? 0).toBe(0);
});

test('filter fallout selects the first legal card and first/last rear layers stay bounded', () => {
  const onSelect = vi.fn();
  const {host, root} = mount(carousel({onSelect, selectedId: 'missing'}));
  expect(onSelect).toHaveBeenCalledWith('a');
  expect(host.querySelector('[data-testid="store-carousel-back-5-preview"]')?.getAttribute('aria-label')).toBe('B相邻卡片预览');
  expect(host.querySelector('[data-testid="store-carousel-back-10-preview"]')?.getAttribute('aria-label')).toBe('C相邻卡片预览');

  act(() => root.render(carousel({selectedId: 'c'})));
  expect(host.querySelector('[data-testid="store-carousel-back-5"]')).toBeNull();
  expect(host.querySelector('[data-testid="store-carousel-back-10"]')).toBeNull();
});

test('native momentum selection does not issue a second programmatic scroll', () => {
  function Harness() {
    const [selectedId, setSelectedId] = useState('a');
    return carousel({onSelect: setSelectedId, selectedId});
  }
  const {host} = mount(createElement(Harness));
  act(() => fixture.flatListProps.onLayout({nativeEvent: {layout: {width: 375}}}));
  fixture.scrollToIndex.mockClear();
  fixture.scrollToOffset.mockClear();

  act(() => {
    host.querySelector('[data-testid="store-carousel-viewport"]')?.dispatchEvent(new Event('touchmove', {bubbles: true}));
    fixture.flatListProps.onMomentumScrollEnd({nativeEvent: {contentOffset: {x: 320}}});
  });

  expect(fixture.scrollToIndex).not.toHaveBeenCalled();
  expect(fixture.scrollToOffset).not.toHaveBeenCalled();
});
