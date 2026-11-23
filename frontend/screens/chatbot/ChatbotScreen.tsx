import { useCallback, useEffect, useRef, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {AppState} from 'react-native';
import {draftBuffer} from '../../services/draftBuffer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { ApiError } from '@intellideploy/api-client';
import { authAPI, phase1Api } from '../../services/api';
import { clearDraft, readDraft } from '../../services/workspaceStorage';
import { ChatbotPage, CreateWorkspaceView } from '../../features/chatbot/CreateWorkspaceView';

export default function ChatbotScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ prompt?: string | string[] }>();
  const selectedPrompt = typeof params.prompt === 'string' && params.prompt.length <= 4000 ? params.prompt : '';
  const insets = useSafeAreaInsets();
  const [prompt, setPrompt] = useState('');
  const [draftKey, setDraftKey] = useState('');
  const [lastApp, setLastApp] = useState<string | null>(null);
  const [ownerId, setOwnerId] = useState<number | null>(null);
  const [rule, setRule] = useState('');
  const [balance, setBalance] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const ownership = useRef(0), currentKey = useRef('');
  const latestInput = useRef({content: '', revision: 0});
  useEffect(() => {
    const listener = AppState.addEventListener('change', state => {
      const key = currentKey.current, scope = ownership.current;
      if (state !== 'active' && key) void draftBuffer.dispose(key).catch(() => {
        if (scope === ownership.current) setError('草稿未能保存，请稍后重试');
      });
    });
    return () => listener.remove();
  }, []);
  useFocusEffect(useCallback(() => {
    let active = true;
    let generation = 0;
    async function restore() {
      const request = ++generation;
      ++ownership.current;
      const previousKey = currentKey.current;
      currentKey.current = ''; latestInput.current = {content: '', revision: 0};
      if (previousKey) void draftBuffer.dispose(previousKey).catch(() => {});
      setOwnerId(null); setDraftKey(''); setPrompt(''); setLastApp(null);
      setRule(''); setBalance(null); setError('');
      try {
        const token = await authAPI.getToken();
        if (!token) return;
        const user = (await authAPI.getMe()).data;
        const key = `intellideploy:${user.id}:create`;
        await draftBuffer.dispose(key);
        const [draft, last, policy, quota] = await Promise.all([readDraft(key), AsyncStorage.getItem(`intellideploy:${user.id}:last-app`), phase1Api.getPolicy(), phase1Api.getBalance()]);
        if (!active || request !== generation || token !== await authAPI.getToken()) return;
        currentKey.current = key; latestInput.current = {content: draft?.content || selectedPrompt, revision: 0};
        if (selectedPrompt && !draft?.content) draftBuffer.update(key, selectedPrompt);
        setOwnerId(user.id); setDraftKey(key); setPrompt(draft?.content || selectedPrompt); setLastApp(last); setRule(policy.failed_usage_rule); setBalance(quota.available_units); setError('');
      } catch (exc) { if (active && request === generation) setError(exc instanceof Error ? exc.message : '无法恢复需求，请稍后重试'); }
    }
    void restore();
    const unsubscribe = authAPI.subscribe(() => { void restore(); });
    return () => { active = false; ++generation; ++ownership.current; unsubscribe(); const key = currentKey.current; currentKey.current = ''; if (key) void draftBuffer.dispose(key).catch(() => {}); };
  }, [selectedPrompt]));
  async function create() {
    if (inputScope !== ownership.current || submitting.current || !currentKey.current || !latestInput.current.content.trim()) return;
    const key = currentKey.current, scope = ownership.current;
    submitting.current = true; setBusy(true); setError('');
    try {
      // update happened synchronously with native input; never overwrite it with
      // the render closure's prompt before flushing the latest revision.
      const draft = await draftBuffer.flush(key);
      if (scope !== ownership.current || key !== currentKey.current) return;
      const revision = latestInput.current.revision;
      const result = await phase1Api.createApp(draft.content, undefined, draft.operationId);
      if (scope !== ownership.current) return;
      await AsyncStorage.setItem(`intellideploy:${ownerId}:last-app`, result.app_id);
      await clearDraft(key, draft.operationId);
      if (scope !== ownership.current) return;
      if (latestInput.current.revision === revision) await draftBuffer.dispose(key);
      if (scope !== ownership.current) return;
      router.push({ pathname: '/app-detail/[id]', params: { id: result.app_id } });
    } catch (exc) {
      if (scope !== ownership.current) return;
      if (exc instanceof ApiError && exc.status === 401) router.replace({ pathname: '/login', params: { next: '/chatbot' } });
      else setError(exc instanceof Error ? exc.message : '暂时无法提交，重试会保留原请求');
    } finally { submitting.current = false; setBusy(false); }
  }
  async function leave(navigate: () => void) {
    const key = currentKey.current, scope = ownership.current;
    try {if (key) await draftBuffer.dispose(key); if (scope === ownership.current) navigate();}
    catch {if (scope === ownership.current) setError('草稿未能保存，请稍后重试');}
  }
  const inputScope = ownership.current;
  return <ChatbotPage insets={insets} onBack={() => {void leave(() => router.back());}} onProducts={() => {void leave(() => router.push('/app-gallery'));}} onBilling={() => {void leave(() => router.push('/billing'));}}>
    <CreateWorkspaceView prompt={prompt} quotaText={balance === null ? '正在读取账户额度…' : `可用额度：${balance}`}
      policyText={rule} lastApp={lastApp} busy={busy} editable={Boolean(draftKey)} error={error}
      onChangePrompt={value => { if (inputScope !== ownership.current || !draftKey || draftKey !== currentKey.current) return; latestInput.current = {content: value, revision: latestInput.current.revision + 1}; setPrompt(value); const key = currentKey.current, scope = ownership.current; if (key) draftBuffer.update(key, value, () => {if (scope === ownership.current) setError('草稿未能保存，请稍后重试');}); }}
      onCreate={() => { void create(); }} onContinue={() => { if (lastApp) void leave(() => router.push({ pathname: '/app-detail/[id]', params: { id: lastApp } })); }} />
  </ChatbotPage>;
}
