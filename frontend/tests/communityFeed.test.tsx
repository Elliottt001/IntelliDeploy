/** @vitest-environment happy-dom */
import {act,createElement} from 'react';
import {createRoot,type Root} from 'react-dom/client';
import {afterEach,expect,test,vi} from 'vitest';
(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
const api=vi.hoisted(()=>({read:vi.fn(),tokens:vi.fn(),token:'a' as string|null,listeners:new Set<(token:string|null)=>void>()}));
vi.mock('../services/api',()=>({phase1Api:{listCommunityPosts:api.read},authAPI:{subscribe:(listener:(token:string|null)=>void)=>{api.listeners.add(listener);return()=>api.listeners.delete(listener);}}}));
vi.mock('../services/authStorage',()=>({authStorage:{getToken:async()=>api.tokens()??api.token}}));
vi.mock('expo-router',async()=>{const React=await import('react');return {useFocusEffect:(callback:()=>void)=>React.useEffect(callback,[callback])};});
let root:Root;let feed:any;
const post=(id:string)=>({id,author:'作者',title:'标题',body:'全文',tags:[],created_at:'2026-11-14T00:00:00Z'});
async function mount(){
 const module=await import('../features/community/useCommunityPosts');
 function Probe(){feed=module.useCommunityPosts();return createElement('div',null,JSON.stringify(feed.data));}
 root=createRoot(document.createElement('div'));await act(async()=>root.render(createElement(Probe)));
}
afterEach(()=>{if(root)act(()=>root.unmount());api.read.mockReset();api.tokens.mockReset();api.token='a';});
test('loads public text, deduplicates pagination and preserves posts on page failure for retry',async()=>{
 api.read.mockResolvedValueOnce({items:[post('1')],next_cursor:'next'}).mockRejectedValueOnce(Error('offline')).mockResolvedValueOnce({items:[post('1'),post('2')],next_cursor:null});
 await mount();expect(feed.data.items[0].body).toBe('全文');
 await act(async()=>feed.more());expect(feed.error).toBeTruthy();expect(feed.data.items).toHaveLength(1);
 await act(async()=>feed.more());expect(feed.data.items.map((p:any)=>p.id)).toEqual(['1','2']);expect(feed.error).toBe('');
});
test('initial loading error retry and empty are distinct',async()=>{
 let resolve:any;api.read.mockImplementationOnce(()=>new Promise(r=>resolve=r)).mockRejectedValueOnce(Error('offline')).mockResolvedValueOnce({items:[],next_cursor:null});
 await mount();expect(feed.loading).toBe(true);expect(feed.data).toBeNull();
 await act(async()=>{resolve({items:[post('1')],next_cursor:null});});
 await act(async()=>feed.retry());expect(feed.data).toBeNull();expect(feed.error).toBeTruthy();
 await act(async()=>feed.retry());expect(feed.data.items).toEqual([]);expect(feed.loading).toBe(false);
});
test('retry invalidates older requests and changed account rejects pending responses',async()=>{
 let old:any,next:any;api.read.mockImplementationOnce(()=>new Promise(r=>old=r)).mockImplementationOnce(()=>new Promise(r=>next=r));
 await mount();await act(async()=>feed.retry());
 await act(async()=>old({items:[post('stale')],next_cursor:null}));expect(feed.data).toBeNull();
 api.token='b';await act(async()=>next({items:[post('other-account')],next_cursor:null}));expect(feed.data).toBeNull();
});

test('a retry during awaited account verification cannot commit the previous response',async()=>{
 let verify:any;
 api.tokens.mockReturnValueOnce('a').mockImplementationOnce(()=>new Promise(r=>verify=r));
 api.read.mockResolvedValueOnce({items:[post('old')],next_cursor:null}).mockResolvedValueOnce({items:[post('new')],next_cursor:null});
 await mount();expect(feed.data).toBeNull();
 await act(async()=>feed.retry());expect(feed.data.items[0].id).toBe('new');
 await act(async()=>verify('a'));expect(feed.data.items[0].id).toBe('new');
});
test('credential read failure ends loading with retryable error instead of an unhandled rejection',async()=>{
 api.tokens.mockRejectedValueOnce(Error('storage unavailable'));
 await mount();expect(feed.error).toBeTruthy();expect(feed.loading).toBe(false);expect(feed.data).toBeNull();
});

for(const token of ['replacement-account',null])test(`auth invalidation to ${token} rejects the old response and recovers in place`,async()=>{
 let old:any,replacement:any;
 api.read.mockImplementationOnce(()=>new Promise(r=>old=r)).mockImplementationOnce(()=>new Promise(r=>replacement=r));
 await mount();
 await act(async()=>{api.token=token;api.listeners.forEach(listener=>listener(token));});
 await act(async()=>old({items:[post('old-account')],next_cursor:null}));
 expect(feed.data).toBeNull();expect(feed.loading).toBe(true);
 expect(replacement).toBeTypeOf('function');
 await act(async()=>replacement({items:[post('replacement')],next_cursor:null}));
 expect(feed.data.items[0].id).toBe('replacement');expect(feed.loading).toBe(false);expect(feed.error).toBe('');
});
test('unnotified token change rejects stale text but provides a usable retry',async()=>{
 let old:any;api.read.mockImplementationOnce(()=>new Promise(r=>old=r)).mockResolvedValueOnce({items:[post('recovered')],next_cursor:null});
 await mount();api.token='changed-outside-auth-api';
 await act(async()=>old({items:[post('stale')],next_cursor:null}));
 expect(feed.data).toBeNull();expect(feed.error).toBeTruthy();expect(feed.loading).toBe(false);
 await act(async()=>feed.retry());expect(feed.data.items[0].id).toBe('recovered');
});
test('repeated anonymous 401 notifications stop at a retryable error instead of a reload loop',async()=>{
 const unauthorized=async()=>{api.token=null;api.listeners.forEach(listener=>listener(null));throw Error('401');};
 api.read.mockImplementationOnce(unauthorized).mockImplementationOnce(unauthorized).mockResolvedValueOnce({items:[post('retried')],next_cursor:null});
 await mount();expect(feed.error).toBeTruthy();expect(feed.loading).toBe(false);expect(feed.data).toBeNull();
 await act(async()=>feed.retry());expect(feed.data.items[0].id).toBe('retried');
});
