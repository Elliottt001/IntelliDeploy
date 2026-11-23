// @vitest-environment happy-dom
import {act, createElement, forwardRef, useImperativeHandle, type ReactNode} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, beforeEach, expect, test, vi} from 'vitest';

const fixture = vi.hoisted(() => ({
  flatListProps: null as any,
  listeners: new Set<(token: string | null) => void>(),
  push: vi.fn(),
  read: vi.fn(),
  replace: vi.fn(),
  scrollViews: 0,
  token: 'account-a' as string | null,
}));

vi.mock('expo-router', async () => {
  const React = await import('react');
  const Stack = () => null;
  Stack.Screen = () => null;
  return {
    Stack,
    useFocusEffect: (callback: () => void) => React.useEffect(callback, [callback]),
    useRouter: () => ({push: fixture.push, replace: fixture.replace}),
  };
});
vi.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({bottom: 12, left: 0, right: 0, top: 44}),
}));
vi.mock('react-native', async () => {
  const web = await vi.importActual<any>('react-native-web');
  const FlatList = forwardRef((props: any, ref) => {
    fixture.flatListProps = props;
    useImperativeHandle(ref, () => ({scrollToIndex: vi.fn()}));
    const header = typeof props.ListHeaderComponent === 'function' ? createElement(props.ListHeaderComponent) : props.ListHeaderComponent;
    const footer = typeof props.ListFooterComponent === 'function' ? createElement(props.ListFooterComponent) : props.ListFooterComponent;
    return createElement('div', {'data-testid': props.testID}, header,
      props.data.slice(0, 12).map((item: any, index: number) =>
        createElement('div', {key: props.keyExtractor(item, index)}, props.renderItem({item, index}))), footer);
  });
  return {
    ...web,
    FlatList,
    ScrollView: ({children, ...props}: any) => {
      fixture.scrollViews += 1;
      return createElement('div', props, children);
    },
    TextInput: ({onChangeText, testID, value, ...props}: any) => createElement('input', {
      ...props,
      'data-testid': testID,
      onInput: (event: InputEvent) => onChangeText((event.target as HTMLInputElement).value),
      value,
    }),
    useWindowDimensions: () => ({fontScale: 2, height: 812, scale: 3, width: 375}),
  };
});
vi.mock('../components/WorkspacePage', () => ({
  default: ({children}: any) => createElement('main', null, children),
  Action: ({disabled, label, onPress}: any) => createElement('button', {disabled, onClick: onPress}, label),
  workspaceStyles: {card: {}, muted: {}, text: {}},
}));
vi.mock('../components/mobile', () => ({
  CircleAction: () => null,
  EmptyState: ({title}: any) => createElement('div', null, title),
  ErrorState: ({message, onRetry}: any) => createElement('button', {onClick: onRetry}, message),
}));
vi.mock('../features/community/CommunityBackground', () => ({
  default: ({children}: any) => createElement('main', {'data-testid': 'community-background'}, children),
}));
vi.mock('../features/community/DiscoveryCard', () => ({
  CommunitySourceControls: ({onSearch, onTop}: any) => createElement('div', null,
    createElement('button', {'data-testid': 'open-search', onClick: onSearch}, 'search'),
    createElement('button', {'data-testid': 'latest-ten', onClick: onTop}, 'latest')),
  CommunitySourceHeading: ({kind}: any) => createElement('span', null, kind),
  CommunitySourceRail: () => createElement('div', {'data-testid': 'community-horizontal-rail'}),
}));
vi.mock('../features/community/FeaturedPublication', () => ({default: () => null}));
vi.mock('../features/navigation/usePublicShare', () => ({
  usePublicShare: () => ({feedback: '', share: vi.fn()}),
}));
vi.mock('../services/api', () => ({
  authAPI: {subscribe: (listener: (token: string | null) => void) => {fixture.listeners.add(listener); return () => fixture.listeners.delete(listener);}},
  phase1Api: {
    listCommunityPosts: (...args: unknown[]) => fixture.read(...args),
    listFavorites: vi.fn(),
    listPublications: vi.fn(),
    listRecentApps: vi.fn(),
  },
}));
vi.mock('../services/authStorage', () => ({authStorage: {getToken: async () => fixture.token}}));

import CommunityScreen from '../screens/community/CommunityScreen';

const roots = new Set<Root>();
const post = (id: string, body = `body-${id}`) => ({
  id,
  author: `author-${id}`,
  title: `title-${id}`,
  body,
  tags: ['tag'],
  created_at: '2026-11-20T00:00:00Z',
});

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  fixture.flatListProps = null;
  fixture.listeners.clear();
  fixture.push.mockReset();
  fixture.read.mockReset();
  fixture.replace.mockReset();
  fixture.scrollViews = 0;
  fixture.token = 'account-a';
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

function input(element: HTMLInputElement, value: string) {
  element.value = value;
  element.dispatchEvent(new InputEvent('input', {bubbles: true}));
}

test('fixture-only multipage feed mounts a bounded vertical window with the horizontal rail in its header', async () => {
  let resolveNext!: (page: unknown) => void;
  fixture.read
    .mockResolvedValueOnce({items: Array.from({length: 1000}, (_, index) => post(String(index))), next_cursor: 'next'})
    .mockImplementationOnce(() => new Promise((resolve) => {resolveNext = resolve;}));
  const {host} = await mount(createElement(CommunityScreen));

  expect(fixture.flatListProps.data).toHaveLength(1000);
  expect(host.querySelectorAll('[data-testid^="community-post-"]')).toHaveLength(12);
  expect(host.querySelector('[data-testid="community-horizontal-rail"]')).not.toBeNull();
  expect(fixture.scrollViews).toBe(0);

  act(() => {
    void fixture.flatListProps.onEndReached();
    void fixture.flatListProps.onEndReached();
  });
  await act(async () => {});
  expect(fixture.read).toHaveBeenCalledTimes(2);
  await act(async () => resolveNext({items: [post('999'), post('1000')], next_cursor: null}));
  expect(fixture.flatListProps.data).toHaveLength(1001);
});

test('stable ids retain the native visible anchor and long selectable bodies are never truncated', async () => {
  const longBody = '长正文'.repeat(1000);
  fixture.read.mockResolvedValue({items: [post('long', longBody)], next_cursor: null});
  await mount(createElement(CommunityScreen));

  expect(fixture.flatListProps.keyExtractor(post('anchor'))).toBe('anchor');
  expect(fixture.flatListProps.maintainVisibleContentPosition).toEqual({minIndexForVisible: 0});
  expect(fixture.flatListProps.onViewableItemsChanged).toBeTypeOf('function');
  const row = fixture.flatListProps.renderItem({item: post('long', longBody), index: 0});
  const body = row.props.children[2];
  expect(body.props.children).toBe(longBody);
  expect(body.props.numberOfLines).toBeUndefined();
  expect(body.props.selectable).toBe(true);
});

test('a changed query rejects the old response and publishes only the new result', async () => {
  let resolveOld!: (page: unknown) => void;
  let resolveNew!: (page: unknown) => void;
  fixture.read
    .mockImplementationOnce(() => new Promise((resolve) => {resolveOld = resolve;}))
    .mockImplementationOnce(() => new Promise((resolve) => {resolveNew = resolve;}));
  const {host} = await mount(createElement(CommunityScreen));
  act(() => (host.querySelector('[data-testid="open-search"]') as HTMLElement).click());
  act(() => input(host.querySelector('[data-testid="community-search-input"]') as HTMLInputElement, 'new-query'));
  const search = Array.from(host.querySelectorAll('button')).find((button) => button.textContent === '搜索公开帖子')!;
  act(() => search.click());

  await act(async () => resolveOld({items: [post('stale')], next_cursor: null}));
  expect(fixture.flatListProps.data).toEqual([]);
  await act(async () => resolveNew({items: [post('fresh')], next_cursor: null}));
  expect(fixture.flatListProps.data.map((item: {id: string}) => item.id)).toEqual(['fresh']);
  expect(fixture.read.mock.calls[1].slice(1)).toEqual(['new-query', undefined]);
});
