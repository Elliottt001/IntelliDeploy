import { expect, test, vi } from 'vitest';
import { createApiClient, ApiError } from '../src/client';

test('create carries auth and idempotency without duplicating the API prefix', async () => {
  const fetchImpl = vi.fn<typeof fetch>(async () => new Response(JSON.stringify({app_id:'a',job_id:'j',status:'QUEUED'}),{status:201}));
  const api=createApiClient({baseUrl:'https://api.test',getToken:async ()=>'test-token',fetchImpl});
  expect(await api.createApp('笔记',100,'once')).toEqual({app_id:'a',job_id:'j',status:'QUEUED'});
  const [url,init]=fetchImpl.mock.calls[0];
  expect(url).toBe('https://api.test/api/apps');
  expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer test-token');
  expect(new Headers(init?.headers).get('Idempotency-Key')).toBe('once');
  expect(JSON.parse(init?.body as string)).toEqual({prompt:'笔记',budget_units:100});
});

test('developer evaluation runs use the isolated mode-selecting endpoint', async () => {
  const fetchImpl = vi.fn<typeof fetch>(async () => new Response(JSON.stringify({app_id:'a',job_id:'j',status:'QUEUED'}),{status:201}));
  const api=createApiClient({baseUrl:'https://api.test',getToken:async ()=>'developer-token',fetchImpl});
  expect(await api.createEvaluationRun('笔记',100,'linux-ready','hybrid','evaluation-once')).toEqual({app_id:'a',job_id:'j',status:'QUEUED'});
  const [url,init]=fetchImpl.mock.calls[0];
  expect(url).toBe('https://api.test/api/evaluation/runs');
  expect(new Headers(init?.headers).get('Idempotency-Key')).toBe('evaluation-once');
  expect(JSON.parse(init?.body as string)).toEqual({prompt:'笔记',budget_units:100,target_id:'linux-ready',algorithm_mode:'hybrid'});
});

test('same origin requests read the backend error contract', async () => {
  const fetchImpl=vi.fn<typeof fetch>(async () => new Response(JSON.stringify({error:{code:'ACTIVE_JOB_EXISTS',message:'处理中',retryable:false}}),{status:409}));
  const api=createApiClient({baseUrl:'',fetchImpl});
  await expect(api.sendMessage('a','继续','key')).rejects.toMatchObject({status:409,code:'ACTIVE_JOB_EXISTS'});
  expect(fetchImpl.mock.calls[0][0]).toBe('/api/apps/a/messages');
});

test('download sends authentication without putting the token in the URL',async () => {
  const fetchImpl=vi.fn<typeof fetch>(async () => new Response('archive'));
  const api=createApiClient({baseUrl:'https://api.test',getToken:async ()=>'test-token',fetchImpl});
  expect(await (await api.downloadArtifact('a','v')).text()).toBe('archive');
  expect(fetchImpl.mock.calls[0][0]).toBe('https://api.test/api/apps/a/versions/v/artifact');
});

test('quota methods read the shared account endpoints',async () => {
  const fetchImpl=vi.fn<typeof fetch>(async () => new Response(JSON.stringify({available_units:70,reserved_units:30})));
  const api=createApiClient({baseUrl:'',fetchImpl});
  expect(await api.getBalance()).toEqual({available_units:70,reserved_units:30});
  expect(fetchImpl.mock.calls[0][0]).toBe('/api/quota/balance');
});

test('payment orders and cancellation share auth and stable idempotency keys', async () => {
  const calls: Array<[string, RequestInit | undefined]> = [];
  const api = createApiClient({ baseUrl: '', getToken: async () => 'account-token', fetchImpl: async (input, init) => {
    calls.push([String(input), init]); return new Response(JSON.stringify({ order_id: 'order-1', status: 'CREATED' }));
  } });
  expect(await api.createOrder('monthly', 'stripe', 'buy-once')).toMatchObject({ order_id: 'order-1' });
  await api.getOrder('order-1');
  await api.cancelSubscription('cancel-once');
  expect(calls.map(([url]) => url)).toEqual(['/api/quota/orders', '/api/quota/orders/order-1', '/api/quota/subscription/cancel']);
  expect(JSON.parse(calls[0][1]?.body as string)).toEqual({ sku_id: 'monthly', provider: 'stripe' });
  expect(new Headers(calls[0][1]?.headers).get('Idempotency-Key')).toBe('buy-once');
  expect(new Headers(calls[2][1]?.headers).get('Idempotency-Key')).toBe('cancel-once');
  expect(calls.every(([, init]) => new Headers(init?.headers).get('Authorization') === 'Bearer account-token')).toBe(true);
});

test('public catalog uses the anonymous catalog path', async () => {
  const fetchImpl = vi.fn<typeof fetch>(async () => new Response(JSON.stringify([])));
  const api = createApiClient({ baseUrl: '', fetchImpl });
  expect(await api.listPublicSkus()).toEqual([]);
  expect(fetchImpl.mock.calls[0][0]).toBe('/api/catalog/skus');
});

test('snapshot reads can be cancelled when a mobile screen leaves the foreground', async () => {
  const controller = new AbortController();
  const fetchImpl = vi.fn<typeof fetch>(async (_url, init) => {
    if (init?.signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    return new Response(JSON.stringify({ id: 'job' }));
  });
  const api = createApiClient({ baseUrl: '', fetchImpl });
  controller.abort();
  await expect(api.getJob('job', controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
  await expect(api.getApp('app', controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
});

test('community copies, instance operations and login exchange share authenticated endpoints',async()=>{
  const calls:Array<[string,RequestInit|undefined]>=[];
  const transport:typeof fetch=async(input,init)=>{calls.push([String(input),init]);return new Response(JSON.stringify({code:'single-use-code',expires_in:60,items:[],next_cursor:null}));};
  const api=createApiClient({baseUrl:'',getToken:async()=>'private-platform-token',fetchImpl:transport});
  await api.createCopy('publication',undefined,'copy-once');
  await api.startInstance('instance','start-once');
  await api.deleteInstance('instance',false,'delete-once');
  await api.issueLoginCode('instance','https://app.example/api/platform/callback');
  await api.listFavorites('cursor');
  expect(calls.map(([path])=>path)).toEqual(['/api/publications/publication/copies','/api/instances/instance/start','/api/instances/instance','/api/instances/instance/login-code','/api/library/favorites?cursor=cursor']);
  expect(JSON.parse(calls[2][1]?.body as string)).toEqual({confirmation:'DELETE',delete_data:false});
  expect(new Headers(calls[0][1]?.headers).get('Idempotency-Key')).toBe('copy-once');
  expect(calls.every(([url])=>!url.includes('private-platform-token'))).toBe(true);
});

test('public posts use the feed endpoint and encode pagination cursors without auth', async () => {
  const page = { items: [{ id: 'post-1', author: '实际作者', title: null, body: '完整正文', tags: ['开发'], created_at: '2026-11-14T00:00:00Z' }], next_cursor: 'next+/=&?' };
  const fetchImpl = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(page)));
  const api = createApiClient({ baseUrl: 'https://api.test/', fetchImpl });
  expect(await api.listCommunityPosts()).toEqual(page);
  expect(await api.listCommunityPosts(page.next_cursor)).toEqual(page);
  expect(fetchImpl.mock.calls.map(([url]) => url)).toEqual([
    'https://api.test/api/community/posts',
    'https://api.test/api/community/posts?cursor=next%2B%2F%3D%26%3F',
  ]);
  expect(fetchImpl.mock.calls.every(([, init]) => init?.method === 'GET' && !new Headers(init.headers).has('Authorization'))).toBe(true);
});

test('unified auth returns credentials and recovery confirmation accepts 204',async()=>{
 const calls:Array<[string,RequestInit|undefined]>=[];
 const api=createApiClient({baseUrl:'',fetchImpl:async(input,init)=>{
  calls.push([String(input),init]);
  return String(input).endsWith('/confirm')?new Response(null,{status:204}):new Response(JSON.stringify({access_token:'issued',token_type:'bearer',created:true}));
 }});
 expect(await api.exchangeAuth('new@test','password')).toMatchObject({created:true});
 await api.confirmPasswordRecovery('new@test','12345678','replacement');
 expect(JSON.parse(calls[0][1]!.body as string)).toEqual({account:'new@test',password:'password'});
 expect(calls[1][0]).toBe('/auth/password-recovery/confirm');
});

test('recovery rate limits expose the server retry interval without parsing the message',async()=>{
 const api=createApiClient({baseUrl:'',fetchImpl:async()=>new Response(JSON.stringify({error:{code:'RATE_LIMITED',message:'请稍后重试',retryable:true}}),{status:429,headers:{'Retry-After':'120'}})});
 await expect(api.requestPasswordRecovery('test@example.com')).rejects.toMatchObject({status:429,retryAfterSeconds:120});
});
