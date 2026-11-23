// @vitest-environment happy-dom
import {act, createElement, forwardRef, useImperativeHandle, type ReactNode} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, beforeEach, expect, test, vi} from 'vitest';

const fixture = vi.hoisted(() => ({
  listPublications: vi.fn(),
  flatListProps: null as any,
  push: vi.fn(),
  replace: vi.fn(),
  scrollViews: 0,
}));

vi.mock('expo-router', () => {
  const Stack = () => null;
  Stack.Screen = () => null;
  return {Stack, useRouter: () => ({push: fixture.push, replace: fixture.replace})};
});
vi.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({bottom: 12, left: 0, right: 0, top: 44}),
}));
vi.mock('react-native', async () => {
  const web = await vi.importActual<any>('react-native-web');
  const FlatList = forwardRef((props: any, ref) => {
    fixture.flatListProps = props;
    useImperativeHandle(ref, () => ({scrollToItem: vi.fn()}));
    const header = typeof props.ListHeaderComponent === 'function'
      ? createElement(props.ListHeaderComponent)
      : props.ListHeaderComponent;
    const footer = typeof props.ListFooterComponent === 'function'
      ? createElement(props.ListFooterComponent)
      : props.ListFooterComponent;
    return createElement(
      'div',
      {'data-testid': props.testID},
      header,
      props.data.slice(0, 12).map((item: any, index: number) =>
        createElement('div', {key: props.keyExtractor(item, index)}, props.renderItem({item, index})),
      ),
      footer,
    );
  });
  return {
    ...web,
    FlatList,
    Platform: {OS: 'ios', select: (values: Record<string, unknown>) => values.ios ?? values.default},
    ScrollView: ({children, ...props}: any) => {
      fixture.scrollViews += 1;
      return createElement('div', {...props, 'data-scroll-view': 'true'}, children);
    },
    useWindowDimensions: () => ({fontScale: 2, height: 812, scale: 3, width: 375}),
  };
});
vi.mock('../components/mobile', () => ({
  AppBackground: ({children, testID}: any) => createElement('main', {'data-testid': testID}, children),
  BottomNav: () => null,
  CircleAction: () => null,
  EmptyState: ({title}: any) => createElement('div', null, title),
  ErrorState: ({message, onRetry}: any) => createElement('button', {onClick: onRetry}, message),
}));
vi.mock('../features/navigation/usePublicShare', () => ({
  usePublicShare: () => ({feedback: '', share: vi.fn()}),
}));
vi.mock('../features/navigation/nativeRootNavigation', () => ({navigateMobileRoute: vi.fn()}));
vi.mock('../services/api', () => ({
  phase1Api: {listPublications: (...args: unknown[]) => fixture.listPublications(...args)},
}));

import StoreRankingScreen from '../features/store/StoreRankingScreen';
import type {Publication} from '../features/store/publicationViewModel';

const roots = new Set<Root>();
const post = (id: string, updatedAt = '2026-11-20T00:00:00Z'): Publication => ({
  id,
  app_id: `app-${id}`,
  instance_id: `instance-${id}`,
  version_id: `version-${id}`,
  name: `A very long ranking title ${id} that must wrap under large fonts`,
  summary: `summary-${id}`,
  features: [],
  creator: `creator-${id}`,
  preview_url: null,
  url: null,
  available: true,
  payer_policy: 'VISITOR',
  sponsor_period: 'DAY',
  sponsor_limit_units: 100,
  copy_url: `/copy/${id}`,
  updated_at: updatedAt,
});

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  fixture.flatListProps = null;
  fixture.listPublications.mockReset();
  fixture.push.mockReset();
  fixture.replace.mockReset();
  fixture.scrollViews = 0;
});

afterEach(() => {
  act(() => roots.forEach((root) => root.unmount()));
  roots.clear();
  document.body.innerHTML = '';
});

async function mount(node: ReactNode) {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  roots.add(root);
  await act(async () => root.render(node));
  return {host, root};
}

test('fixture-only 1000 rows use one bounded virtual window with header and footer', async () => {
  fixture.listPublications.mockResolvedValue({
    items: Array.from({length: 1000}, (_, index) => post(String(index))),
    next_cursor: 'cursor-1000',
  });
  const {host} = await mount(createElement(StoreRankingScreen));

  expect(fixture.flatListProps.data).toHaveLength(1000);
  expect(host.querySelectorAll('[data-testid^="store-ranking-row-"]')).toHaveLength(12);
  expect(host.textContent).toContain('公开应用近期更新');
  expect(host.textContent).toContain('榜单仅排序当前已加载的应用');
  expect(fixture.scrollViews).toBe(0);
});

test('one request runs per cursor and a failed cursor can be retried without duplicate rows', async () => {
  let rejectPage!: (cause: Error) => void;
  fixture.listPublications
    .mockResolvedValueOnce({items: [post('a')], next_cursor: 'cursor-a'})
    .mockImplementationOnce(() => new Promise((_resolve, reject) => {rejectPage = reject;}))
    .mockResolvedValueOnce({items: [post('a'), post('b', '2026-11-21T00:00:00Z')], next_cursor: null});
  await mount(createElement(StoreRankingScreen));

  act(() => {
    void fixture.flatListProps.onEndReached();
    void fixture.flatListProps.onEndReached();
  });
  expect(fixture.listPublications).toHaveBeenCalledTimes(2);
  await act(async () => rejectPage(Error('offline')));

  await act(async () => fixture.flatListProps.onEndReached());
  expect(fixture.listPublications).toHaveBeenCalledTimes(3);
  expect(fixture.flatListProps.data.map((item: Publication) => item.id)).toEqual(['b', 'a']);
});

test('stable row keys preserve the native visible anchor and large-font rows remain dynamic', async () => {
  fixture.listPublications.mockResolvedValue({items: [post('a'), post('b')], next_cursor: null});
  await mount(createElement(StoreRankingScreen));

  expect(fixture.flatListProps.keyExtractor(post('anchor'))).toBe('anchor');
  expect(fixture.flatListProps.maintainVisibleContentPosition).toEqual({minIndexForVisible: 0});
  expect(fixture.flatListProps.getItemLayout).toBeUndefined();
  const row = fixture.flatListProps.renderItem({item: post('large-font'), index: 0});
  const name = row.props.children[2].props.children[0];
  expect(row.props.style[0].minHeight).toBeGreaterThan(0);
  expect(row.props.style[1].width).toBeLessThanOrEqual(305);
  expect(name.props.numberOfLines).toBeUndefined();
});
