import {useCallback,useRef,useState} from 'react';
import {useFocusEffect} from 'expo-router';
import type {components} from '@intellideploy/api-client';
import {authAPI,phase1Api} from '../../services/api';
import {authStorage} from '../../services/authStorage';
type Page=components['schemas']['CommunityPostPage'];
// A focus/retry epoch owns both pages and errors; a token change must never publish old-account responses.
export function useCommunityPosts(enabled=true,query='',limit?:number){
 const [data,setData]=useState<Page|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(false),[revision,setRevision]=useState(0);
 const epoch=useRef(0),busy=useRef(false),observedToken=useRef<string|null|undefined>(undefined);
 const read=useCallback(async(cursor:string|undefined,request:number)=>{
  busy.current=true;setLoading(true);setError('');
  let token:string|null|undefined;
  const current=async()=>{const activeToken=await authStorage.getToken();if(request!==epoch.current)return false;if(token!==activeToken){setData(null);setError('登录状态已变化，请重试读取帖子。');return false;}return true;};
  try{token=await authStorage.getToken();if(request!==epoch.current)return;observedToken.current=token;const page=await phase1Api.listCommunityPosts(cursor,query,limit);if(await current())setData(previous=>cursor?{...page,items:Array.from(new Map([...(previous?.items??[]),...page.items].map(post=>[post.id,post])).values())}:page);}
  catch{if(request===epoch.current&&(token===undefined||await current().catch(()=>request===epoch.current)))setError(cursor?'更多帖子加载失败，请重试。':'帖子暂时无法加载，请重试。');}
  finally{if(request===epoch.current){busy.current=false;setLoading(false);}}
 },[query,limit]);
 useFocusEffect(useCallback(()=>{
  const request=++epoch.current;busy.current=false;setData(null);setError('');setLoading(false);
  const unsubscribe=enabled?authAPI.subscribe(token=>{
   // A repeated anonymous 401 is an error to retry, not an endless reload loop.
   if(token===observedToken.current)return;
   observedToken.current=token;++epoch.current;setData(null);setError('');setLoading(true);setRevision(value=>value+1);
  }):()=>{};
  if(enabled)void read(undefined,request);
  return()=>{unsubscribe();++epoch.current;};
 },[enabled,read,revision]));
 return {data,error,loading,retry:()=>setRevision(value=>value+1),more:()=>{if(!busy.current&&data?.next_cursor)return read(data.next_cursor,epoch.current);}};
}
