// @vitest-environment happy-dom
import {act, createElement, Fragment, forwardRef, useImperativeHandle} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, beforeEach, expect, test, vi} from 'vitest';
const fixture = vi.hoisted(() => ({list: null as any, scrolls: 0, rows: 0, end: vi.fn()}));
vi.mock('react-native', async () => {
  const web = await vi.importActual<any>('react-native-web');
  return {...web, useWindowDimensions: () => ({width: 375, height: 812, scale: 3, fontScale: 2}),
    FlatList: forwardRef((props: any, ref) => {
      fixture.list = props;
      useImperativeHandle(ref, () => ({scrollToEnd: fixture.end}));
      const part = (value: any) => typeof value === 'function' ? createElement(value) : value;
      return createElement('div', {'data-testid': props.testID}, part(props.ListHeaderComponent),
        props.data.slice(0, props.initialNumToRender).map((item: any, index: number) =>
          createElement(Fragment, {key: props.keyExtractor(item)}, props.renderItem({item, index}))), part(props.ListFooterComponent));
    }),
    ScrollView: ({children}: any) => {fixture.scrolls++; return createElement('div', null, children);},
    Text: ({children, testID}: any) => {if (testID?.startsWith('conversation-content-')) fixture.rows++; return createElement('span', {'data-testid': testID}, children);},
  };
});
vi.mock('../components/mobile', () => ({AppBackground: ({children}: any) => createElement('main', null, children), CircleAction: () => null, MiboStage: () => null}));
vi.mock('../components/mobile/FigmaText', () => ({FigmaText: () => null}));
vi.mock('../components/mobile/sourceRouteShared', () => ({SourceRouteNode: ({children}: any) => createElement('div', null, children)}));
vi.mock('../components/mobile/glass/SourceGlassSurface', () => ({SourceGlassSurface: () => null, sourceSurfacePaintStyle: () => ({})}));
vi.mock('../components/mobile/ChatComposer', () => ({chatComposerFigmaEvidence: {height: 54}, ChatComposer: ({value}: any) => createElement('input', {'data-testid': 'composer', value, readOnly: true})}));
import {AppConversationView, type AppConversationViewProps} from '../features/chatbot/AppConversationView';
import {ChatbotPage} from '../features/chatbot/CreateWorkspaceView';
import {getJobVisualState} from '../features/chatbot/jobVisualState';
let root: Root, host: HTMLDivElement;
const noop = () => {};
const messages = Array.from({length: 500}, (_, index) => ({id: `m-${index}`, role: 'user', content: `长文-${index}-${'正文'.repeat(300)}`}));
const props = (conversation = messages, id = 'app-a'): AppConversationViewProps => ({app: {id, name: 'app', conversation} as any,
  conversation: conversation as any, jobState: getJobVisualState(null), content: '', editable: true, busy: false,
  onChangeContent: noop, onSend: noop, onRefresh: noop, onResume: noop, onCancel: noop, onBilling: noop, onRestart: noop});
beforeEach(() => {(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true; fixture.list = null; fixture.scrolls = fixture.rows = 0; fixture.end.mockReset(); host = document.createElement('div'); document.body.append(host); root = createRoot(host);});
afterEach(() => {act(() => root.unmount()); document.body.innerHTML = '';});
const render = async (input = props()) => {await act(async () => root.render(createElement(AppConversationView, input)));};
test('500-message fixture has one bounded window, stable ids and selectable untruncated dynamic rows', async () => {
  await render();
  expect(fixture.list).not.toBeNull(); expect(fixture.list.data).toHaveLength(500);
  expect(host.querySelectorAll('[data-testid^="conversation-content-"]').length).toBeLessThan(20);
  expect(fixture.list.keyExtractor(messages[300])).toBe('m-300');
  expect(fixture.list.getItemLayout).toBeUndefined();
  expect(fixture.list.maintainVisibleContentPosition).toEqual({minIndexForVisible: 0});
  const row = fixture.list.renderItem({item: messages[300], index: 300});
  // Inspect the real row component, not a truncated fixture projection.
  const body = row.type.type(row.props).props.children[1];
  expect(body.props.children).toBe(messages[300].content); expect(body.props.selectable).toBe(true); expect(body.props.numberOfLines).toBeUndefined();
});
test('append follows only at bottom, keyboard resize retains reading position, and typing does not recommit history', async () => {
  const input = props(); await render(input); expect(fixture.list).not.toBeNull();
  const scroll = (y: number) => fixture.list.onScroll({nativeEvent: {contentOffset: {y}, contentSize: {height: 4000}, layoutMeasurement: {height: 600}}});
  scroll(100); fixture.list.onContentSizeChange(375, 4100); expect(fixture.end).not.toHaveBeenCalled();
  const appended = [...messages, {id: 'new', role: 'assistant', content: 'real-prop-append'}];
  await render({...input, conversation: appended as any}); fixture.list.onContentSizeChange(375, 4200); expect(fixture.end).not.toHaveBeenCalled();
  scroll(3400); fixture.list.onContentSizeChange(375, 4200); expect(fixture.end).toHaveBeenCalledTimes(1);
  const rows = fixture.rows; await render({...input, conversation: appended as any, content: '即时输入'}); expect(fixture.rows).toBe(rows);
  expect((host.querySelector('[data-testid="composer"]') as HTMLInputElement).value).toBe('即时输入');
});
test('actual detail composition lifts the list out of the page ScrollView and keeps keyboard composer independent', async () => {
  await act(async () => root.render(createElement(ChatbotPage, {insets: {top: 44, bottom: 34, left: 0, right: 0}, onBack: noop, onProducts: noop, onBilling: noop,
    keyboardHeight: 300, footer: createElement('input', {'data-testid': 'independent-composer'}), children: createElement(Fragment, null,
      createElement('span', null, 'Mibo header'), createElement(AppConversationView, {...props(), showComposer: false}), createElement('span', null, 'delivery footer'))})));
  expect(fixture.list).not.toBeNull(); expect(fixture.scrolls).toBe(0);
  expect(host.textContent).toContain('Mibo header'); expect(host.textContent).toContain('delivery footer');
  expect(host.querySelector('[data-testid="chatbot-composer-anchor"]')?.contains(host.querySelector('[data-testid="independent-composer"]'))).toBe(true);
  expect(host.querySelector('[data-testid="conversation-list"]')?.contains(host.querySelector('[data-testid="independent-composer"]'))).toBe(false);
});
test('switching app scope remounts the anchor and publishes no old messages', async () => {
  await render(); expect(fixture.list).not.toBeNull(); fixture.list.onScroll({nativeEvent: {contentOffset: {y: 0}, contentSize: {height: 4000}, layoutMeasurement: {height: 600}}});
  await render(props([{id: 'b', role: 'user', content: 'account-b'}], 'app-b'));
  expect(host.textContent).toContain('account-b'); expect(host.textContent).not.toContain('长文-');
  fixture.list.onContentSizeChange(375, 100); expect(fixture.end).toHaveBeenCalledTimes(1);
});

test('create representative anchors its composer outside the scrolling suggestions at keyboard height', async () => {
  const {CreateWorkspaceView} = await import('../features/chatbot/CreateWorkspaceView');
  await act(async () => root.render(createElement(ChatbotPage, {insets: {top: 44, bottom: 34, left: 0, right: 0}, onBack: noop, onProducts: noop, onBilling: noop, keyboardHeight: 300},
    createElement(CreateWorkspaceView, {prompt: 'create', quotaText: '', policyText: '', lastApp: null, busy: false, editable: true, error: '', onChangePrompt: noop, onCreate: noop, onContinue: noop}))));
  expect(host.querySelector('[data-testid="chatbot-composer-anchor"]')?.contains(host.querySelector('[data-testid="composer"]'))).toBe(true);
});
