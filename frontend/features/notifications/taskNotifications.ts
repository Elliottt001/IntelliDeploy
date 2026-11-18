import type {components} from '@intellideploy/api-client';
type Job=components['schemas']['JobSnapshot'];
export type TaskNotification={key:string;appId:string;appName:string;jobId:string;status:Job['status'];phase:string;updatedAt:string};
export function toTaskNotifications(userId:number,items:readonly {appId:string;appName:string;job:Job}[]):TaskNotification[]{
 return items.map(({appId,appName,job})=>({key:`${userId}:${job.id}:${job.event_cursor}:${job.status}`,appId,appName,jobId:job.id,status:job.status,phase:job.phase,updatedAt:job.updated_at})).sort((a,b)=>Date.parse(b.updatedAt)-Date.parse(a.updatedAt)||b.jobId.localeCompare(a.jobId));
}
export const notificationStorageKey=(userId:number)=>`intellideploy:${userId}:task-notification-read`;
type TaskReader={listMyApps:(cursor?:string,signal?:AbortSignal)=>Promise<{items:{id:string;name:string}[];next_cursor?:string|null}>;getApp:(id:string,signal?:AbortSignal)=>Promise<{latest_job?:Job|null}>};
export async function readOwnedTaskNotifications(userId:number,signal:AbortSignal,api:TaskReader):Promise<TaskNotification[]>{
 const assertActive=()=>{if(signal.aborted)throw new Error('任务读取已取消');};
 const apps:Array<{id:string;name:string}>=[],seen=new Set<string>();let cursor:string|undefined;
 do{
  assertActive();const page=await api.listMyApps(cursor,signal);
  for(const item of page.items)if(!apps.some(a=>a.id===item.id)&&apps.length<100)apps.push(item);
  cursor=page.next_cursor??undefined;if(cursor&&seen.has(cursor))throw Error('任务分页游标重复，请重试');if(cursor)seen.add(cursor);
 }while(cursor&&apps.length<100&&seen.size<5);
 let index=0;const items:Array<{appId:string;appName:string;job:Job}>=[];
 await Promise.all(Array.from({length:Math.min(4,apps.length)},async()=>{
  while(index<apps.length){assertActive();const app=apps[index++];const detail=await api.getApp(app.id,signal);assertActive();if(detail.latest_job)items.push({appId:app.id,appName:app.name,job:detail.latest_job});}
 }));
 return toTaskNotifications(userId,items);
}
