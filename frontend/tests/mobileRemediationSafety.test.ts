// @vitest-environment happy-dom
import {act, createElement, useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach, beforeEach, expect, test, vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {compileScenarioInput, loadScenarioRegistry} from '../scripts/mobile-remediation-evidence.mjs';

test.each(['android', 'ios'])('T7.5 on %s refuses route taps as complete lifecycle input', platform => {
  const scenario = loadScenarioRegistry().scenarios.find((row: {task: string}) => row.task === 'T7.5');
  expect(scenario.windows).toMatchObject({continuousMs: 1_200_000, foregroundBackgroundCycles: 5, independentRestart: true});
  expect(compileScenarioInput({scenario, appId: 'example.offline', platform}))
    .toMatchObject({status: 'NOT_RUN', flow: null, commands: []});
});

const local = vi.hoisted(() => ({data: new Map<string, string>(), nextId: 0,
  stack: ['/', '/chatbot'], router: {back: () => { local.stack.pop(); }, push: () => {}, replace: () => {}},
  page: null as null | {onBack(): void}, view: null as null | {prompt: string; onChangePrompt(value: string): void}}));
vi.mock('@react-native-async-storage/async-storage', () => ({default: {
  getItem: async (key: string) => local.data.get(key) ?? null,
  setItem: async (key: string, value: string) => { local.data.set(key, value); },
  removeItem: async (key: string) => { local.data.delete(key); },
}}));
vi.mock('expo-crypto', () => ({randomUUID: () => `safety-operation-${++local.nextId}`}));
vi.mock('expo-secure-store', () => ({getItemAsync: async () => null, setItemAsync: async () => {}, deleteItemAsync: async () => {}}));
vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('expo-router', () => ({useRouter: () => local.router, useLocalSearchParams: () => ({}), useFocusEffect: (callback: () => void | (() => void)) => useEffect(callback, [callback])}));
vi.mock('react-native-safe-area-context', () => ({useSafeAreaInsets: () => ({top: 0, bottom: 0, left: 0, right: 0})}));
// Keep the screen controller real; replace only expensive source presentation.
vi.mock('../features/chatbot/CreateWorkspaceView', () => ({
  ChatbotPage: (props: {children?: React.ReactNode; onBack(): void}) => { local.page = props; return props.children; },
  CreateWorkspaceView: (props: {prompt: string; onChangePrompt(value: string): void}) => { local.view = props; return createElement('p', null, props.prompt); },
}));
import {authAPI, phase1Api} from '../services/api';
import {authStorage} from '../services/authStorage';
import {readDraft, saveDraft, clearDraft} from '../services/workspaceStorage';
import {subscribeJob} from '../services/jobPolling';
import {getJobVisualState} from '../features/chatbot/jobVisualState';
import {openDelivery} from '../services/openDelivery';
import ChatbotScreen from '../screens/chatbot/ChatbotScreen';

beforeEach(async () => {
  await authAPI.clearToken(); local.data.clear(); local.nextId = 0;
  local.stack = ['/', '/chatbot']; local.page = null; local.view = null;
  (globalThis as typeof globalThis & {IS_REACT_ACT_ENVIRONMENT: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

test('late A401 uses real conditional storage and cannot clear B or notify B logout', async () => {
  const requested: string[] = [], notified: (string | null)[] = [];
  let release!: (response: Response) => void;
  vi.stubGlobal('fetch', (_input: unknown, init?: RequestInit) => {
    requested.push(new Headers(init?.headers).get('Authorization')!);
    return new Promise<Response>(done => { release = done; });
  });
  const stop = authAPI.subscribe(token => notified.push(token));
  try {
    await authAPI.setToken('fixture-A', 'memory');
    const pending = phase1Api.listMyApps();
    const rejected = expect(pending).rejects.toMatchObject({status: 401});
    await vi.waitFor(() => expect(requested).toEqual(['Bearer fixture-A']));
    await authAPI.clearToken(); await authAPI.setToken('fixture-B', 'memory');
    notified.length = 0;
    release(new Response(JSON.stringify({error: {message: 'expired fixture'}}), {status: 401}));
    await rejected;
    expect(await authStorage.getToken()).toBe('fixture-B');
    expect(notified).toEqual([]);
  } finally { stop(); }
});

test('a stopped old Job read cannot overwrite the replacement cancelled snapshot', async () => {
  vi.useFakeTimers();
  const appState = {currentState: 'active', addEventListener: () => ({remove() {}})};
  let release!: (value: {status: string}) => void;
  const seen: string[] = [];
  const stopOld = subscribeJob('old-job', value => { seen.push(value.status); }, {appState, readJob: () => new Promise<{status: string}>(done => { release = done; })});
  stopOld();
  const stopNew = subscribeJob('new-job', value => { seen.push(value.status); }, {appState, readJob: async () => ({status: 'CANCELLED'})});
  release({status: 'RUNNING'});
  await vi.advanceTimersByTimeAsync(30000);
  expect(seen).toEqual(['CANCELLED']);
  stopNew();
});

test('uncertain create retry reuses the persisted operationId and preserves newer draft', async () => {
  await authAPI.setToken('fixture-A', 'memory');
  const writes: RequestInit[] = [];
  vi.stubGlobal('fetch', async (_input: unknown, init?: RequestInit) => {
    writes.push(init!); throw new TypeError('controlled offline fixture');
  });
  const first = await saveDraft('intellideploy:1:create', 'draft-one');
  await expect(phase1Api.createApp(first.content, undefined, first.operationId)).rejects.toThrow();
  const retry = await saveDraft('intellideploy:1:create', 'draft-one');
  await expect(phase1Api.createApp(retry.content, undefined, retry.operationId)).rejects.toThrow();
  expect(writes.map(write => new Headers(write.headers).get('Idempotency-Key'))).toEqual(['safety-operation-1', 'safety-operation-1']);
  expect(retry).toEqual(first);
  const current = await saveDraft('intellideploy:1:create', 'draft-two');
  await clearDraft('intellideploy:1:create', first.operationId);
  expect(await readDraft('intellideploy:1:create')).toEqual(current);
});

test('screen back uses the retained stack and does not clear its saved draft', async () => {
  await authAPI.setToken('fixture-A', 'memory');
  vi.spyOn(authAPI, 'getMe').mockResolvedValue({data: {id: 1}} as Awaited<ReturnType<typeof authAPI.getMe>>);
  vi.spyOn(phase1Api, 'getPolicy').mockResolvedValue({failed_usage_rule: 'fixture'} as Awaited<ReturnType<typeof phase1Api.getPolicy>>);
  vi.spyOn(phase1Api, 'getBalance').mockResolvedValue({available_units: 10} as Awaited<ReturnType<typeof phase1Api.getBalance>>);
  const key = 'intellideploy:1:create';
  const host = document.createElement('div'), root = createRoot(host);
  try {
    await act(async () => { root.render(createElement(ChatbotScreen)); });
    await act(async () => { local.view!.onChangePrompt('saved-before-back'); });
    await act(async () => { local.page!.onBack(); });
    expect(local.stack).toEqual(['/']);
    expect((await readDraft(key))?.content).toBe('saved-before-back');
  } finally { await act(async () => { root.unmount(); }); }
});

test('cancelled and failed states keep visible recovery semantics without fake progress', () => {
  const base = {id: 'fixture-job', app_id: 'fixture-app', kind: 'GENERATE', phase: 'clarifying', event_cursor: 0,
    usage_units: 0, result: null, question: null, error: null, created_at: '2026-11-21T00:00:00Z', updated_at: '2026-11-21T00:00:00Z'} as const;
  expect(getJobVisualState({...base, status: 'CANCELLED'})).toMatchObject({kind: 'cancelled', canCompose: true, canCancel: false, percentage: null});
  expect(getJobVisualState({...base, status: 'FAILED', error: {code: 'FIXTURE', message: 'controlled failure', retryable: true}})).toMatchObject({kind: 'failed', detailItems: ['controlled failure']});
});

test('external delivery cannot acquire a platform identity or clear retained navigation/draft', async () => {
  const saved = await saveDraft('intellideploy:1:create', 'return-after-delivery');
  const opened: string[] = [];
  const delivery = {kind: 'EXTERNAL_LINK', app_id: 'fixture-app', job_id: 'fixture-job', url: 'https://delivery.example.invalid/fixture',
    repo_url: 'https://repository.example.invalid/fixture', source_ref: 'fixture-ref', summary: 'offline fixture', features: [],
    verified_at: '2026-11-21T00:00:00Z', verification_refs: [], report_url: 'https://report.example.invalid/fixture'} as const;
  await openDelivery({...delivery, features: [], verification_refs: []}, async () => { throw Error('must not issue platform identity'); }, async url => { opened.push(url); });
  expect(opened).toEqual(['https://delivery.example.invalid/fixture']);
  expect(await readDraft('intellideploy:1:create')).toEqual(saved);
  expect(local.stack).toEqual(['/', '/chatbot']);
});

test('incomplete native safety and absent sandbox evidence cannot become an executable composite or PASS', () => {
  const row = loadScenarioRegistry().scenarios.find((row: {name: string}) => row.name === 'safety');
  expect(compileScenarioInput({scenario: row, appId: 'cn.elliotttzhang.intellideploy', platform: 'android'})).toMatchObject({status: 'NOT_RUN', commands: [], flow: null});
  expect(row.evidenceMapping.sandboxPayment).toMatchObject({required: true, separateApproval: true, status: 'NOT_RUN'});
  expect(row.evidenceMapping.nativeFunctionStatus).toBe('NOT_RUN');
  const flow = readFileSync(resolve('.maestro/remediation-safety.yaml'), 'utf8');
  const commands = flow.split('---\n')[1].trim().split('\n').map(line => JSON.parse(line.slice(2)));
  expect(commands[0]).toEqual({assertTrue: '${MOBILE_SAFETY_INPUT_APPROVED == "true"}'});
  expect(commands.at(-2)).toEqual({assertTrue: '${MOBILE_SANDBOX_PAYMENT_APPROVED == "true"}'});
  expect(commands.at(-1).runFlow.file).toBe('${MOBILE_SAFETY_SANDBOX_FLOW}');
  expect(JSON.stringify(commands)).not.toMatch(/launchApp|stopApp|clearState|install|http:/);
});
