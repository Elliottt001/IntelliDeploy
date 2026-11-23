// @vitest-environment happy-dom
import React, {act, createElement} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, beforeEach, expect, test, vi} from 'vitest';
const fixture = vi.hoisted(() => ({data: new Map<string, string>(), writes: [] as [string, string][], fail: false, block: null as null | ((key: string) => Promise<void>), next: 0, view: null as any, page: null as any, detail: null as any, router: null as any, token: 'a', selected: '', listeners: new Set<() => void>(), appListeners: new Set<(state: string) => void>(), create: vi.fn(), send: vi.fn(), push: vi.fn(), replace: vi.fn()}));
vi.mock('@react-native-async-storage/async-storage', () => ({default: {
  getItem: async (key: string) => fixture.data.get(key) ?? null,
  setItem: async (key: string, value: string) => {if (fixture.fail) throw new Error('local write failed'); await fixture.block?.(key); fixture.writes.push([key, value]); fixture.data.set(key, value);},
  removeItem: async (key: string) => {fixture.data.delete(key);},
}}));
vi.mock('expo-crypto', () => ({randomUUID: () => `operation-${++fixture.next}`}));
vi.mock('react-native', async () => ({...(await vi.importActual<any>('react-native-web')), AppState: {currentState: 'active', addEventListener: (_: string, fn: any) => {fixture.appListeners.add(fn); return {remove: () => fixture.appListeners.delete(fn)};}}}));
vi.mock('expo-router', () => ({useLocalSearchParams: () => ({prompt: fixture.selected}), useRouter: () => fixture.router, useFocusEffect: (fn: any) => React.useEffect(fn, [fn])}));
vi.mock('react-native-safe-area-context', () => ({useSafeAreaInsets: () => ({top: 44, bottom: 34, left: 0, right: 0})}));
vi.mock('../services/api', () => ({authAPI: {getToken: async () => fixture.token, getMe: async () => ({data: {id: fixture.token === 'a' ? 1 : 2}}), subscribe: (fn: any) => {fixture.listeners.add(fn); return () => fixture.listeners.delete(fn);}},
  phase1Api: {getApp: async () => ({id: 'app', name: fixture.token, conversation: [], active_job: null, latest_job: null}), getPolicy: async () => ({failed_usage_rule: 'fixture-only'}), getBalance: async () => ({available_units: 10}), createApp: (...args: any[]) => fixture.create(...args), sendMessage: (...args: any[]) => fixture.send(...args)}}));
vi.mock('../features/chatbot/CreateWorkspaceView', () => ({viewStyles: {caption: {}, error: {}, products: {}}, ChatbotPage: (props: any) => {fixture.page = props; return createElement('main', null, props.children, props.footer);}, CreateWorkspaceView: (props: any) => {fixture.view = props; return createElement('span', null, props.prompt, props.error);}}));
vi.mock('../components/mobile', () => ({MiboStage: () => null, JobProgress: () => null}));
vi.mock('../components/mobile/ChatComposer', () => ({ChatComposer: () => null}));
vi.mock('../components/mobile/ActualReplyText', () => ({ActualReplyText: () => null}));
vi.mock('../components/mobile/VisualPendingSection', () => ({VisualPendingSection: ({children}: any) => children}));
vi.mock('../components/mobile/BrandHeader', () => ({BrandHeader: () => null}));
vi.mock('../components/DeliveryCard', () => ({default: () => null}));
vi.mock('../components/InstanceControls', () => ({default: () => null}));
vi.mock('../components/PublicationSettings', () => ({default: () => null}));
vi.mock('../features/chatbot/AppConversationView', () => ({AppConversationView: (props: any) => {fixture.detail = props; return createElement('span', null, props.app.name, props.content);}}));
let root: Root | undefined;
beforeEach(() => {vi.resetModules(); vi.useFakeTimers(); fixture.data.clear(); fixture.writes = []; fixture.fail = false; fixture.block = null; fixture.next = 0; fixture.token = 'a'; fixture.selected = ''; fixture.listeners.clear(); fixture.appListeners.clear(); fixture.create.mockReset().mockResolvedValue({app_id: 'created-app'}); fixture.push.mockReset(); fixture.replace.mockReset(); fixture.router = {push: fixture.push, replace: fixture.replace, back: fixture.push}; fixture.send.mockReset().mockResolvedValue({});});
afterEach(async () => {if (root) await act(async () => {root!.unmount();}); root = undefined; document.body.innerHTML = ''; vi.useRealTimers();});
async function load() {
  return {storage: await import('../services/workspaceStorage'), buffer: (await import('../services/draftBuffer')).draftBuffer};
}
test('100 immediate inputs coalesce into one quiet-window write and flush returns the latest stable operation id', async () => {
  const {buffer} = await load();
  for (let i = 1; i <= 100; i++) buffer.update('a:create', `中文${i}`);
  await vi.advanceTimersByTimeAsync(299); expect(fixture.writes).toHaveLength(0);
  await vi.advanceTimersByTimeAsync(1); expect(fixture.writes).toHaveLength(1);
  const latest = await buffer.flush('a:create'); expect(latest.content).toBe('中文100');
  expect(await buffer.flush('a:create')).toEqual(latest); expect(fixture.writes).toHaveLength(1);
});
test('an update during an in-flight write is included in awaited flush, with no old acknowledgement erasing new text', async () => {
  const {buffer, storage} = await load(); let release!: () => void;
  fixture.block = () => new Promise<void>(r => {release = r;});
  buffer.update('a:app', 'old'); const flushing = buffer.flush('a:app'); await vi.advanceTimersByTimeAsync(0);
  buffer.update('a:app', 'new'); fixture.block = null; release();
  expect((await flushing).content).toBe('new');
  const oldId = JSON.parse(fixture.writes[0][1]).operationId;
  await storage.clearDraft('a:app', oldId); expect((await storage.readDraft('a:app'))?.content).toBe('new');
});
test('different draft keys and accounts do not queue behind a blocked write', async () => {
  const {buffer} = await load(); let release!: () => void;
  fixture.block = key => key.startsWith('a:') ? new Promise<void>(r => {release = r;}) : Promise.resolve();
  buffer.update('a:create', 'private-a'); const a = buffer.flush('a:create'); await vi.advanceTimersByTimeAsync(0);
  buffer.update('b:create', 'private-b'); let b: any;
  const writingB = buffer.flush('b:create').then(value => {b = value;}); await vi.advanceTimersByTimeAsync(0);
  expect(b?.content).toBe('private-b'); fixture.block = null; release(); await a; await writingB;
});
test('failed flush prevents a submitted operation, retains dirty text through failed dispose and retries with latest value', async () => {
  const {buffer, storage} = await load(); const submit = vi.fn(); fixture.fail = true;
  buffer.update('a:create', 'unsaved');
  await expect(buffer.flush('a:create').then(submit)).rejects.toThrow('local write failed'); expect(submit).not.toHaveBeenCalled();
  await expect(buffer.dispose('a:create')).rejects.toThrow('local write failed');
  fixture.fail = false; const latest = await buffer.flush('a:create'); expect(latest.content).toBe('unsaved');
  await buffer.dispose('a:create'); expect(await storage.readDraft('a:create')).toEqual(latest);
});
test('dispose flushes latest once, and a successful cleared operation is not resurrected on exit', async () => {
  const {buffer, storage} = await load(); buffer.update('a:create', 'final');
  await buffer.dispose('a:create'); const final = await storage.readDraft('a:create'); expect(final?.content).toBe('final');
  buffer.update('a:create', 'final'); const sent = await buffer.flush('a:create'); await storage.clearDraft('a:create', sent.operationId);
  await buffer.dispose('a:create'); expect(await storage.readDraft('a:create')).toBeNull();
});

async function mountCreate() {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const {default: Screen} = await import('../screens/chatbot/ChatbotScreen');
  const host = document.createElement('div'); document.body.append(host); root = createRoot(host);
  await act(async () => root!.render(createElement(Screen)));
}
test('create consumer displays input immediately and submits the newest same-tick draft after durable flush', async () => {
  fixture.data.set('intellideploy:1:create', JSON.stringify({content: 'restored', operationId: 'restored-id'}));
  await mountCreate(); const view = fixture.view;
  await act(async () => {view.onChangePrompt('最新同帧输入'); view.onCreate();});
  expect(fixture.create.mock.calls[0]?.[0]).toBe('最新同帧输入');
  expect(fixture.writes.some(([key, raw]) => key.endsWith(':create') && JSON.parse(raw).content === '最新同帧输入')).toBe(true);
});
test('failed create flush stays visible and blocks API submission; background saves an unsubmitted latest input', async () => {
  fixture.data.set('intellideploy:1:create', JSON.stringify({content: 'restored', operationId: 'restored-id'}));
  await mountCreate(); fixture.fail = true;
  await act(async () => {fixture.view.onChangePrompt('dirty'); fixture.view.onCreate();});
  expect(fixture.create).not.toHaveBeenCalled(); expect(fixture.view.error).toContain('local write failed');
  fixture.fail = false;
  await act(async () => {fixture.appListeners.forEach(fn => fn('background'));});
  expect(JSON.parse(fixture.data.get('intellideploy:1:create')!).content).toBe('dirty');
});
test('account replacement during create flush cannot send the old draft with the new session', async () => {
  fixture.data.set('intellideploy:1:create', JSON.stringify({content: 'restored', operationId: 'restored-id'}));
  await mountCreate(); let release!: () => void;
  fixture.block = key => key.endsWith(':create') ? new Promise<void>(r => {release = r;}) : Promise.resolve();
  await act(async () => {fixture.view.onChangePrompt('private-a'); fixture.view.onCreate();});
  await act(async () => {fixture.token = 'b'; fixture.listeners.forEach(fn => fn());});
  fixture.block = null; await act(async () => {release();});
  expect(fixture.create).not.toHaveBeenCalled(); expect(fixture.view.prompt).toBe(''); expect(fixture.push).not.toHaveBeenCalled();
});

async function mountDetail() {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const {default: Screen} = await import('../screens/app-detail/AppDetailScreen');
  const host = document.createElement('div'); document.body.append(host); root = createRoot(host);
  await act(async () => root!.render(createElement(Screen, {appId: 'app'})));
}
test('detail consumer flushes newest same-tick input, preserves newer edits on old ack, and resets old account content', async () => {
  fixture.data.set('intellideploy:1:message:app', JSON.stringify({content: 'restored', operationId: 'restored-id'}));
  await mountDetail(); const composer = fixture.page.footer.props;
  let acknowledge!: () => void; fixture.send.mockImplementation(() => new Promise<void>(r => {acknowledge = r;}));
  await act(async () => {composer.onChangeText('latest'); composer.onSubmit();});
  expect(fixture.send.mock.calls[0]?.slice(0, 2)).toEqual(['app', 'latest']);
  await act(async () => {fixture.page.footer.props.onChangeText('new-after-send'); acknowledge();});
  expect(fixture.page.footer.props.value).toBe('new-after-send');
  await act(async () => {fixture.token = 'b'; fixture.listeners.forEach(fn => fn());});
  expect(fixture.page.footer.props.value).toBe(''); expect(fixture.detail.app.name).toBe('b');
});

test('a selected route prompt replaces an empty restored draft before create flush', async () => {
  fixture.selected = 'selected-prompt';
  fixture.data.set('intellideploy:1:create', JSON.stringify({content: '', operationId: 'empty-id'}));
  await mountCreate(); await act(async () => {fixture.view.onCreate();});
  expect(fixture.create.mock.calls[0]?.[0]).toBe('selected-prompt');
});

test('uncertain create retries the same durable operation id, and quiet-window failures are visible without sending', async () => {
  await mountCreate(); fixture.fail = true;
  await act(async () => {fixture.view.onChangePrompt('retain-on-retry'); await vi.advanceTimersByTimeAsync(300);});
  expect(fixture.create).not.toHaveBeenCalled(); expect(fixture.view.error).toContain('草稿未能保存');
  fixture.fail = false; fixture.create.mockRejectedValueOnce(new Error('uncertain API fixture'));
  await act(async () => {fixture.view.onCreate();});
  const first = fixture.create.mock.calls[0]; expect(first[0]).toBe('retain-on-retry');
  await act(async () => {fixture.view.onCreate();});
  expect(fixture.create.mock.calls[1][2]).toBe(first[2]);
  expect(fixture.data.get('intellideploy:1:create')).toBeUndefined();
});

test('late input callback from the previous account cannot overwrite the replacement draft', async () => {
  await mountCreate(); const oldInput = fixture.view.onChangePrompt;
  await act(async () => {fixture.token = 'b'; fixture.listeners.forEach(fn => fn());});
  await act(async () => {oldInput('private-a-event'); await vi.advanceTimersByTimeAsync(300);});
  expect(fixture.view.prompt).toBe(''); expect(fixture.data.get('intellideploy:2:create')).toBeUndefined();
});
