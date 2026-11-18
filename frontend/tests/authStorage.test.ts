import { beforeEach, expect, test, vi } from 'vitest';

const stores = vi.hoisted(() => ({ legacy: new Map<string, string>(), secure: new Map<string, string>(), platform: { OS: 'ios' }, failSecure: false }));
vi.mock('react-native', () => ({ Platform: stores.platform }));
vi.mock('@react-native-async-storage/async-storage', () => ({ default: {
  getItem: async (key: string) => stores.legacy.get(key) ?? null,
  setItem: async (key: string, value: string) => { stores.legacy.set(key, value); },
  removeItem: async (key: string) => { stores.legacy.delete(key); },
} }));
vi.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => stores.secure.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => { if (stores.failSecure) throw new Error('unavailable'); stores.secure.set(key, value); },
  deleteItemAsync: async (key: string) => { stores.secure.delete(key); },
}));
beforeEach(() => { stores.legacy.clear(); stores.secure.clear(); stores.platform.OS = 'ios'; stores.failSecure = false; vi.resetModules(); });

test('native login migrates the old token only after storing it securely', async () => {
  stores.legacy.set('token', 'old-token');
  const { authStorage } = await import('../services/authStorage');
  expect(await authStorage.getToken()).toBe('old-token');
  expect(stores.secure.get('token')).toBe('old-token');
  expect(stores.legacy.has('token')).toBe(false);
});

test('a failed secure migration preserves the old token for a later retry', async () => {
  stores.legacy.set('token', 'old-token'); stores.failSecure = true;
  const { authStorage } = await import('../services/authStorage');
  await expect(authStorage.getToken()).rejects.toThrow('unavailable');
  expect(stores.legacy.get('token')).toBe('old-token');
  stores.failSecure = false;
  expect(await authStorage.getToken()).toBe('old-token');
});

test('logout racing migration leaves neither a secure nor a legacy token', async () => {
  stores.legacy.set('token', 'old-token');
  const { authStorage } = await import('../services/authStorage');
  await Promise.all([authStorage.getToken(), authStorage.clearToken()]);
  expect(await authStorage.getToken()).toBeNull();
  expect(stores.legacy.has('token')).toBe(false);
  expect(stores.secure.has('token')).toBe(false);
});

test('browser preview uses its own storage adapter and never invokes native secure storage', async () => {
  stores.platform.OS = 'web'; stores.failSecure = true;
  const { authStorage } = await import('../services/authStorage');
  await authStorage.setToken('preview-token');
  expect(await authStorage.getToken()).toBe('preview-token');
  expect(stores.secure.size).toBe(0);
  await authStorage.clearToken();
  expect(await authStorage.getToken()).toBeNull();
});

test('memory sessions never persist and disappear after process reload', async () => {
  const {authStorage} = await import('../services/authStorage');
  await authStorage.setToken('memory-token','memory');
  expect(await authStorage.getToken()).toBe('memory-token');
  expect(stores.secure.size).toBe(0);expect(stores.legacy.size).toBe(0);
  vi.resetModules();
  expect(await (await import('../services/authStorage')).authStorage.getToken()).toBeNull();
});
test('failed persistence cannot leave an authenticated memory session',async()=>{
  stores.failSecure=true;
  const {authStorage}=await import('../services/authStorage');
  await expect(authStorage.setToken('new-token','persistent')).rejects.toThrow();
  expect(await authStorage.getToken()).toBeNull();
});
test('persistent sessions survive reload and memory mode removes old credentials',async()=>{
  const {authStorage}=await import('../services/authStorage');
  await authStorage.setToken('saved','persistent');vi.resetModules();
  const reloaded=(await import('../services/authStorage')).authStorage;
  expect(await reloaded.getToken()).toBe('saved');
  await reloaded.setToken('temporary','memory');
  expect(stores.secure.size).toBe(0);expect(stores.legacy.size).toBe(0);
});
test('conditional logout cannot clear a replacement token queued before it',async()=>{
 const {authStorage}=await import('../services/authStorage');
 await authStorage.setToken('account-a');
 const replace=authStorage.setToken('account-b');
 const clear=authStorage.clearTokenIfCurrent('account-a');
 await replace;expect(await clear).toBe(false);
 expect(await authStorage.getToken()).toBe('account-b');
 expect(await authStorage.clearTokenIfCurrent('account-b')).toBe(true);
 expect(await authStorage.getToken()).toBeNull();
});
