import {expect,test} from 'vitest';
import {toTaskNotifications,notificationStorageKey,readOwnedTaskNotifications} from '../features/notifications/taskNotifications';
const job={id:'j',app_id:'a',kind:'GENERATE' as const,status:'RUNNING' as const,phase:'building',event_cursor:0,question:null,usage_units:0,result:null,error:null,created_at:'2026-11-18T00:00:00Z',updated_at:'2026-11-18T00:00:00Z'};
test('real snapshots order notifications and omit conversation data',()=>{
 const rows=toTaskNotifications(1,[{appId:'a',appName:'A',job:{...job,id:'older'}},{appId:'b',appName:'B',job:{...job,id:'new',event_cursor:4,updated_at:'2026-11-18T10:00:00Z'}}]);
 expect(rows.map(r=>r.key)).toEqual(['1:new:4:RUNNING','1:older:0:RUNNING']);
 expect(JSON.stringify(rows)).not.toContain('question');expect(notificationStorageKey(1)).not.toBe(notificationStorageKey(2));
});
test('owned task read does not fetch unbounded pages or retain private conversation',async()=>{
 let pages=0;let reads=0;
 const api={listMyApps:async()=>{pages++;return {items:Array.from({length:20},(_,i)=>({id:`${pages}-${i}`,name:'App'})),next_cursor:`next-${pages}`};},getApp:async(id:string)=>{reads++;return {latest_job:{...job,app_id:id},conversation:[{content:'private'}]};}};
 const rows=await readOwnedTaskNotifications(1,new AbortController().signal,api);
 expect(pages).toBe(5);expect(reads).toBe(100);expect(JSON.stringify(rows)).not.toContain('private');
});
test('native signals without throwIfAborted can read tasks and still cancel safely',async()=>{
 const controller=new AbortController();
 Object.defineProperty(controller.signal,'throwIfAborted',{value:undefined});
 let lists=0,details=0;
 const api={listMyApps:async()=>{lists++;return {items:[{id:'a',name:'A'}]};},getApp:async()=>{details++;return {latest_job:job};}};
 expect(await readOwnedTaskNotifications(1,controller.signal,api)).toHaveLength(1);
 controller.abort();
 await expect(readOwnedTaskNotifications(1,controller.signal,api)).rejects.toThrow();
 expect({lists,details}).toEqual({lists:1,details:1});
});
test('native cancellation while detail is in flight discards that task snapshot',async()=>{
 const controller=new AbortController();Object.defineProperty(controller.signal,'throwIfAborted',{value:undefined});
 let finish!:(value:{latest_job:typeof job})=>void;
 const api={listMyApps:async()=>({items:[{id:'a',name:'A'}]}),getApp:()=>new Promise<{latest_job:typeof job}>(resolve=>{finish=resolve;})};
 const pending=readOwnedTaskNotifications(1,controller.signal,api);
 await Promise.resolve();await Promise.resolve();
 controller.abort();finish({latest_job:job});
 await expect(pending).rejects.toThrow();
});
