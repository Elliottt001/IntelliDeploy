import {usePublicShare} from '../navigation/usePublicShare';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Stack, useFocusEffect, useRouter } from 'expo-router';
import { ApiError, type components } from '@intellideploy/api-client';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { authAPI, phase1Api } from '../../services/api';
import { ProductAction, ProductActions, ProductFolder, ProductMessage, ProductPage } from './ProductFolder';
import { ProductList } from './ProductList';
import {createScopedContentStore, retainRows} from '../../services/scopedContentStore';
import type { LibraryKind } from './productViewModel';

type PublicationPage = components['schemas']['PublicationPage'];
// Key the route scope independently of the session generation.
export default function LibraryScreen({ kind }: { kind: LibraryKind }) {
  return <ScopedLibrary key={kind} kind={kind} />;
}

function ScopedLibrary({kind}: {kind: LibraryKind}) {
  const router = useRouter();
  const publicShare=usePublicShare(); const insets = useSafeAreaInsets();
  const [cache] = useState(() => createScopedContentStore<{head: PublicationPage; page: PublicationPage}>());
  const [generation, setGeneration] = useState(0);
  const [data, setData] = useState<PublicationPage | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const epoch = useRef(0), session = useRef(0), owner = useRef<string | null>(null);
  const paging = useRef(false), refreshing = useRef(false);
  const read = kind === 'favorites' ? phase1Api.listFavorites : phase1Api.listRecentApps;
  const nextPath = `/library/${kind}`;
  const title = kind === 'favorites' ? '我的收藏' : '最近使用';

  useEffect(() => authAPI.subscribe(() => {
    ++epoch.current; session.current = cache.clearScope(); owner.current = null;
    setData(null); setExpanded(false); setError(''); setBusy(false); setLoading(true);
    setGeneration(session.current);
  }), [cache]);

  const load = useCallback(async () => {
    if (generation !== session.current) return;
    const request = ++epoch.current;
    const current = () => request === epoch.current && generation === session.current;
    refreshing.current = true; paging.current = false;
    setError(''); setBusy(false);
    if (!owner.current) setLoading(true);
    try {
      const token = await authAPI.getToken();
      if (!current()) return;
      if (!token) {router.replace({pathname: '/login', params:{next: nextPath}}); return;}
      const ownerKey = owner.current ?? `${(await authAPI.getMe()).data.id}:${kind}`;
      if (token !== await authAPI.getToken() || !current()) return;
      const value = await read();
      if (token !== await authAPI.getToken() || !current()) return;
      const previous = cache.read(ownerKey, generation)?.value;
      const keepTail = previous && previous.head.next_cursor === value.next_cursor &&
        previous.head.items.length === value.items.length && previous.head.items.every((row,index) => row.id === value.items[index].id);
      const head = {...value, items: retainRows(previous?.head.items ?? [], value.items, row => row.id)};
      const page = keepTail ? {...previous.page, items: retainRows(previous.page.items, [...head.items, ...previous.page.items.slice(previous.head.items.length)], row => row.id)} : head;
      owner.current = ownerKey;
      const entry = cache.merge(ownerKey, generation, {head, page});
      if (entry) setData(entry.value.page);
    } catch (cause) {
      if (!current()) return;
      if (cause instanceof ApiError && cause.status === 401) router.replace({ pathname: '/login', params: { next: nextPath } });
      else setError('应用暂时无法加载，请重试');
    } finally { if (current()) {refreshing.current = false; setLoading(false);} }
  }, [cache, generation, kind, read, router, nextPath]);
  useFocusEffect(useCallback(() => {
    void load(); return () => { epoch.current++; };
  }, [load]));
  async function more() {
    const ownerKey = owner.current;
    const prior = ownerKey && cache.read(ownerKey, generation)?.value;
    if (!ownerKey || !prior || !prior.page.next_cursor || paging.current || refreshing.current || generation !== session.current) return;
    const request = epoch.current;
    const current = () => request === epoch.current && generation === session.current;
    paging.current = true; setBusy(true); setError('');
    try {
      const value = await read(prior.page.next_cursor);
      if (!current()) return;
      const byId = new Map(prior.page.items.map(row => [row.id, row]));
      for (const row of value.items) byId.set(row.id, row);
      const items = retainRows(prior.page.items, [...byId.values()], row => row.id);
      const entry = cache.merge(ownerKey, generation, {head: prior.head, page: {...value, items}});
      if (entry) setData(entry.value.page);
    } catch (cause) {
      if (!current()) return;
      if (cause instanceof ApiError && cause.status === 401) router.replace({ pathname: '/login', params: { next: nextPath } });
      else setError('更多应用加载失败，可再次加载');
    } finally { if (current()) {paging.current = false; setBusy(false);} }
  }
  const listItems = useMemo(() => data?.items.map(item => ({id:item.id, name:item.name, summary:item.summary, creator:item.creator,
    status:item.available ? '应用正在运行' : '应用暂不可用'})) ?? [], [data?.items]);
  return <>
    <Stack.Screen options={{ headerShown: false }} />
    <ProductPage renderScroll={data && expanded ? (header,footer)=><ProductList key={kind} header={header} footer={footer} onShare={id=>void publicShare.share({kind:'publication',publicationId:id,title:data.items.find(item=>item.id===id)?.name??'公开应用'})} items={listItems} onOpen={id => router.push({ pathname: '/community/[id]', params: { id } })}/> : undefined} listFooter={Boolean(data?.next_cursor) && <ProductActions><ProductAction label={busy ? '加载中…' : '加载更多'} disabled={busy || loading} onPress={() => void more()} testID="library-load-more" /></ProductActions>} title={title} subtitle={kind === 'favorites' ? '点击查看我收藏的应用' : '按最近使用的顺序查看公开应用'} insets={insets} onBack={() => router.push('/app-gallery')} testID={`mobile-library-${kind}`} onShare={()=>void publicShare.share({kind:'community',title:'IntelliDeploy 广场'})}>
      {!!publicShare.feedback&&<ProductMessage>{publicShare.feedback}</ProductMessage>}
      {loading && <ProductMessage>正在读取应用…</ProductMessage>}
      {Boolean(error) && <ProductMessage alert>{error}</ProductMessage>}
      {!loading && Boolean(error) && <ProductAction label="重试" onPress={() => void load()} />}
      {data && <ProductFolder id={kind} title={title} items={data.items} expanded={expanded} hasMore={Boolean(data.next_cursor)} onToggle={() => setExpanded(value => !value)} />}
    </ProductPage>
  </>;
}
