import {useCallback,useRef,useState} from 'react';
import {useFocusEffect} from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {authAPI,phase1Api} from '../../services/api';
import {notificationStorageKey,readOwnedTaskNotifications,type TaskNotification} from './taskNotifications';
export function useTaskNotifications(){
 const epoch=useRef(0),controller=useRef<AbortController|null>(null);
 const [rows,setRows]=useState<TaskNotification[]>([]),[read,setRead]=useState<Set<string>>(new Set()),[userId,setUserId]=useState<number|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[revision,setRevision]=useState(0);
 useFocusEffect(useCallback(()=>{
  const request=++epoch.current;const abort=new AbortController();controller.current=abort;
  setRows([]);setRead(new Set());setUserId(null);setLoading(true);setError('');
  async function load(){
   try{const token=await authAPI.getToken();if(!token){if(request===epoch.current)setError('登录后查看任务更新');return;}
    const user=(await authAPI.getMe()).data;if(request!==epoch.current)return;
    const [next,saved]=await Promise.all([readOwnedTaskNotifications(user.id,abort.signal,phase1Api),AsyncStorage.getItem(notificationStorageKey(user.id))]);
    if(request!==epoch.current||token!==await authAPI.getToken())return;
    let markers:string[]=[];try{const value=JSON.parse(saved??'[]');if(Array.isArray(value))markers=value.filter((x):x is string=>typeof x==='string'&&x.startsWith(user.id+':')).slice(-1000);}catch{}
    setUserId(user.id);setRows(next);setRead(new Set(markers));
   }catch(exc){if(request===epoch.current&&!abort.signal.aborted)setError(exc instanceof Error?exc.message:'任务更新暂时无法读取');}
   finally{if(request===epoch.current)setLoading(false);}
  }
  void load();const unsubscribe=authAPI.subscribe(()=>{++epoch.current;abort.abort();setRows([]);setRead(new Set());setUserId(null);setRevision(x=>x+1);});
  return()=>{++epoch.current;abort.abort();unsubscribe();};
 },[revision]));
 async function markRead(key:string){
  const request=epoch.current;if(userId===null)return;
  const next=new Set([...read,key]);
  try{await AsyncStorage.setItem(notificationStorageKey(userId),JSON.stringify([...next].slice(-1000)));if(request===epoch.current)setRead(next);}
  catch{if(request===epoch.current)setError('已读状态未能保存，请重试');}
 }
 return {rows,read,loading,error,markRead,retry:()=>setRevision(x=>x+1)};
}
