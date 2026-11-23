import {useCallback,useEffect,useRef,useState} from 'react';
import {useFocusEffect} from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {authAPI,phase1Api} from '../../services/api';
import {createScopedContentStore,retainRows} from '../../services/scopedContentStore';
import {notificationStorageKey,readOwnedTaskNotifications,type TaskNotification} from './taskNotifications';

export function useTaskNotifications(){
 const [cache]=useState(()=>createScopedContentStore<TaskNotification[]>());
 const epoch=useRef(0),session=useRef(0),controller=useRef<AbortController|null>(null);
 const markerRevision=useRef(0),owner=useRef<number|null>(null);
 const [rows,setRows]=useState<TaskNotification[]>([]),[read,setRead]=useState<Set<string>>(new Set());
 const [loading,setLoading]=useState(true),[error,setError]=useState(''),[revision,setRevision]=useState(0);
 useEffect(()=>authAPI.subscribe(()=>{
  ++epoch.current;controller.current?.abort();session.current=cache.clearScope();owner.current=null;
  setRows([]);setRead(new Set());setLoading(true);setError('');setRevision(x=>x+1);
 }),[cache]);
 useFocusEffect(useCallback(()=>{
  const request=++epoch.current,generation=session.current,markersAtStart=markerRevision.current;
  const abort=new AbortController();controller.current=abort;
  const current=()=>request===epoch.current&&!abort.signal.aborted&&generation===session.current;
  if(owner.current===null)setLoading(true);
  setError('');
  async function load(){
   try{
    const token=await authAPI.getToken();if(!current())return;
    if(!token){setError('登录后查看任务更新');return;}
    const id=owner.current??(await authAPI.getMe()).data.id;
    if(token!==await authAPI.getToken()||!current())return;
    const [next,saved]=await Promise.all([readOwnedTaskNotifications(id,abort.signal,phase1Api),AsyncStorage.getItem(notificationStorageKey(id))]);
    if(token!==await authAPI.getToken()||!current())return;
    let markers:string[]=[];
    try{const value=JSON.parse(saved??'[]');if(Array.isArray(value))markers=value.filter((x):x is string=>typeof x==='string'&&x.startsWith(id+':')).slice(-1000);}catch{}
    const key=`${id}:notifications`,previous=cache.read(key,generation)?.value??[];
    const entry=cache.merge(key,generation,retainRows(previous,next,row=>row.key));
    if(!entry)return;
    owner.current=id;setRows(entry.value);
    if(markersAtStart===markerRevision.current)setRead(old=>old.size===markers.length&&markers.every(marker=>old.has(marker))?old:new Set(markers));
   }catch(exc){if(current())setError(exc instanceof Error?exc.message:'任务更新暂时无法读取');}
   finally{if(current())setLoading(false);}
  }
  void load();
  return()=>{++epoch.current;abort.abort();if(controller.current===abort)controller.current=null;};
 },[cache,revision]));
 async function markRead(key:string){
  const id=owner.current,generation=session.current;
  if(id===null||!key.startsWith(`${id}:`))return;
  ++markerRevision.current;
  const next=new Set([...read,key]);
  try{await AsyncStorage.setItem(notificationStorageKey(id),JSON.stringify([...next].slice(-1000)));if(generation===session.current)setRead(next);}
  catch{if(generation===session.current)setError('已读状态未能保存，请重试');}
 }
 return {rows,read,loading,error,markRead,retry:()=>setRevision(x=>x+1)};
}
