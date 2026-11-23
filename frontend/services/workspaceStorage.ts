import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';

export type Draft = { content: string; operationId: string };
const pending = new Map<string, Promise<unknown>>();
function serialize<T>(key: string, operation: () => Promise<T>): Promise<T> {
  const result = (pending.get(key) ?? Promise.resolve()).then(operation, operation);
  const tail = result.catch(() => {});
  pending.set(key, tail);
  void tail.then(() => {if (pending.get(key) === tail) pending.delete(key);});
  return result;
}
async function read(key: string): Promise<Draft | null> {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return null;
  try {
    const value = JSON.parse(raw);
    return typeof value.content === 'string' && typeof value.operationId === 'string' ? value : null;
  } catch { return null; }
}
export const readDraft = (key: string) => serialize(key, () => read(key));
export const saveDraft = (key: string, content: string) => serialize(key, async () => {
  const previous = await read(key);
  if (previous?.content === content) return previous;
  const draft = { content, operationId: randomUUID() };
  await AsyncStorage.setItem(key, JSON.stringify(draft));
  return draft;
});
export const clearDraft = (key: string, operationId: string) => serialize(key, async () => {
  if ((await read(key))?.operationId === operationId) await AsyncStorage.removeItem(key);
});
