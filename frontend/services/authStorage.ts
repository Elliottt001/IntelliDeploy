import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const KEY = 'token';
export type SessionMode = 'memory' | 'persistent';
let memoryToken: string | null = null;
let memoryMode = false;
let pending: Promise<unknown> = Promise.resolve();
function serialize<T>(operation: () => Promise<T>): Promise<T> {
  const result = pending.then(operation, operation);
  pending = result.catch(() => {});
  return result;
}

async function readToken(){
    if (memoryMode) return memoryToken;
    if (Platform.OS === 'web') return AsyncStorage.getItem(KEY);
    const current = await SecureStore.getItemAsync(KEY);
    if (current) { await AsyncStorage.removeItem(KEY); return current; }
    const legacy = await AsyncStorage.getItem(KEY);
    if (legacy) {
      await SecureStore.setItemAsync(KEY, legacy);
      await AsyncStorage.removeItem(KEY);
    }
    return legacy;
}
async function clearStoredToken(){
    memoryToken = null; memoryMode = false;
    const cleanup = [AsyncStorage.removeItem(KEY)];
    if (Platform.OS !== 'web') cleanup.push(SecureStore.deleteItemAsync(KEY));
    await Promise.all(cleanup);
}

export const authStorage = {
  getToken: () => serialize(readToken),
  setToken: (token: string, mode: SessionMode = 'persistent') => serialize(async () => {
    if (mode === 'memory') {
      await AsyncStorage.removeItem(KEY);
      if (Platform.OS !== 'web') await SecureStore.deleteItemAsync(KEY);
      memoryToken = token; memoryMode = true;
      return;
    }
    if (Platform.OS === 'web') await AsyncStorage.setItem(KEY, token);
    else {
      await SecureStore.setItemAsync(KEY, token);
      await AsyncStorage.removeItem(KEY);
    }
    memoryToken = null; memoryMode = false;
  }),
  clearToken: () => serialize(clearStoredToken),
  clearTokenIfCurrent: (expected:string|null) => serialize(async()=>{
    if(await readToken()!==expected)return false;
    await clearStoredToken();return true;
  }),
};
