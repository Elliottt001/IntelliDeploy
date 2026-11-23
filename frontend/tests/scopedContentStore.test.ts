// @vitest-environment happy-dom
import React, {act, type ReactNode} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach, beforeEach, expect, test, vi} from 'vitest';
import {refreshOnJobRevision, subscribeJob} from '../services/jobPolling';
import type {components} from '@intellideploy/api-client';

const fixture = vi.hoisted(() => ({owner: 1, focused: true, listeners: new Set<() => void>(), read: vi.fn(), router: {push: vi.fn(), replace: vi.fn()}, folder: null as any, tasks: vi.fn(), notifications: null as null | ReturnType<typeof import('../features/notifications/useTaskNotifications').useTaskNotifications>}));
vi.mock('expo-router', () => ({Stack: {Screen: () => null}, useRouter: () => fixture.router,
  useFocusEffect: (fn: () => void | (() => void)) => React.useEffect(() => fixture.focused ? fn() : undefined, [fn, fixture.focused])}));
vi.mock('react-native-safe-area-context', () => ({useSafeAreaInsets: () => ({top: 0, bottom: 0})}));
vi.mock('../features/navigation/usePublicShare', () => ({usePublicShare: () => ({})}));
vi.mock('../services/api', () => ({authAPI: {
  getToken: async () => `session-${fixture.owner}`, getMe: async () => ({data: {id: fixture.owner}}),
  subscribe: (fn: () => void) => {fixture.listeners.add(fn); return () => fixture.listeners.delete(fn);},
}, phase1Api: {listFavorites: (...args: unknown[]) => fixture.read(...args), listRecentApps: () => Promise.resolve({items: [], next_cursor: null})}}));
vi.mock('../features/products/ProductFolder', () => ({
  ProductPage: ({children}: {children: ReactNode}) => children,
  ProductFolder: (props: any) => {fixture.folder = props; return React.createElement('div', null, props.items.map((x: any) => x.name).join(','));},
  ProductAction: () => null, ProductActions: () => null, ProductMessage: ({children}: {children: ReactNode}) => children,
}));
vi.mock('../features/products/ProductList', () => ({ProductList: () => null}));
vi.mock('@react-native-async-storage/async-storage', () => ({default: {getItem: async () => null, setItem: async () => {}}}));
vi.mock('../features/notifications/taskNotifications', () => ({notificationStorageKey: (id: number) => `fixtures:${id}`, readOwnedTaskNotifications: (...args: unknown[]) => fixture.tasks(...args)}));
import LibraryScreen from '../features/products/LibraryScreen';
import {useTaskNotifications} from '../features/notifications/useTaskNotifications';

const page = (name: string) => ({items: [{id: 'shared-id', name, available: true}], next_cursor: null});
let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
  fixture.owner = 1; fixture.focused = true; fixture.read.mockReset(); fixture.folder = null;
  host = document.createElement('div'); root = createRoot(host);
});
afterEach(async () => {await act(async () => root.unmount()); vi.useRealTimers();});
const render = () => act(async () => root.render(React.createElement(LibraryScreen, {kind: 'favorites'})));

test('same-owner refocus keeps loaded rows and expansion, reusing identical rows after a background refresh', async () => {
  fixture.read.mockResolvedValueOnce(page('only A'));
  let finish!: (value: ReturnType<typeof page>) => void;
  fixture.read.mockImplementationOnce(() => new Promise(resolve => {finish = resolve;}));
  await render();
  const original = fixture.folder.items;
  act(() => fixture.folder.onToggle());
  fixture.focused = false; await render();
  fixture.focused = true; await render();
  expect(host.textContent).toBe('only A');
  expect(fixture.folder.expanded).toBe(true);
  await act(async () => {finish(page('only A'));});
  expect(fixture.folder.items).toBe(original);
});

test('account replacement immediately hides A and its late response cannot overwrite B', async () => {
  fixture.read.mockResolvedValueOnce(page('only A'));
  let finishA!: (value: ReturnType<typeof page>) => void;
  fixture.read.mockImplementationOnce(() => new Promise(resolve => {finishA = resolve;}));
  let finishB!: (value: ReturnType<typeof page>) => void;
  fixture.read.mockImplementationOnce(() => new Promise(resolve => {finishB = resolve;}));
  await render();
  fixture.focused = false; await render(); fixture.focused = true; await render();
  await act(async () => {fixture.owner = 2; fixture.listeners.forEach(fn => fn());});
  expect(host.textContent).not.toContain('only A');
  expect(finishB).toBeTypeOf('function');
  await act(async () => {finishB(page('only B')); finishA(page('late A'));});
  expect(host.textContent).toBe('only B');
});

test('the job stream emits every observation but only changed snapshots trigger detail reads', async () => {
  vi.useFakeTimers();
  type Job = components['schemas']['JobSnapshot'];
  const first = {id:'j', status:'RUNNING', phase:'building', event_cursor:4} as Job;
  const changed = {...first, event_cursor:5};
  const terminal = {...changed, status: 'CANCELLED'} as Job;
  const reads = vi.fn().mockResolvedValueOnce(first).mockResolvedValueOnce({...first}).mockResolvedValueOnce(changed).mockResolvedValueOnce(terminal);
  const observations: number[] = [], detail = vi.fn();
  const refresh = refreshOnJobRevision(first, detail);
  const stop = subscribeJob('j', async (job: Job, signal) => {observations.push(job.event_cursor); await refresh(job, signal);},
    {readJob: reads, appState: {currentState: 'active', addEventListener: () => ({remove() {}})}});
  try {
    await vi.advanceTimersByTimeAsync(10000);
    expect(observations).toEqual([4,4,5,5]);
    expect(detail.mock.calls.map(([job]) => [job.event_cursor, job.status])).toEqual([[5,'RUNNING'], [5,'CANCELLED']]);
  } finally {stop();}
});


test('notification refocus keeps rows, but a blurred session switch removes old notifications', async () => {
  function Probe() {
    const notifications = useTaskNotifications();
    fixture.notifications = notifications;
    return React.createElement('div', null, notifications.rows.map(row => row.appName).join(','));
  }
  const draw = () => act(async () => root.render(React.createElement(Probe)));
  const oldRow = {key: '1:j:0:RUNNING', appName: 'A task'};
  let finish!: (rows: unknown[]) => void;
  fixture.tasks.mockReset().mockResolvedValueOnce([oldRow]).mockImplementationOnce(() => new Promise(resolve => {finish = resolve;}));
  await draw();
  fixture.focused = false; await draw(); fixture.focused = true; await draw();
  expect(host.textContent).toBe('A task');
  fixture.focused = false; await draw();
  await act(async () => {fixture.owner = 2; fixture.listeners.forEach(fn => fn()); finish([oldRow]);});
  expect(host.textContent).toBe('');
  expect(fixture.notifications?.rows).toEqual([]);
});


test('a failed or aborted detail refresh leaves the real job revision retryable', async () => {
  type Job = components['schemas']['JobSnapshot'];
  const initial = {status:'RUNNING',event_cursor:2} as Job, next = {...initial,event_cursor:3};
  const attempt = vi.fn();
  const refresh = refreshOnJobRevision(initial, attempt);
  const abort = new AbortController();
  attempt.mockRejectedValueOnce(new Error('temporary failure'));
  await expect(refresh(next, abort.signal)).rejects.toThrow('temporary failure');
  attempt.mockImplementationOnce(async () => {abort.abort();});
  await refresh(next, abort.signal);
  const retry = new AbortController();
  await refresh(next, retry.signal);
  await refresh({...next}, retry.signal);
  expect(attempt).toHaveBeenCalledTimes(3);
});
