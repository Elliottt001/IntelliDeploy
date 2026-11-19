import {useState} from 'react';
import {Platform,Pressable,Text,TextInput,View} from 'react-native';
import {authAPI,phase1Api} from '../../services/api';

/** Internal native harness: real exchange, real delayed HTTP 401, real SecureStore. */
export default function NativeSessionFaults(){
 const [fields,setFields]=useState({owner:'',password:'',other:'',otherPassword:''});const [status,setStatus]=useState('等待受控账号');
 async function run(){
  if(Platform.OS==='web'){setStatus('仅支持原生验收');return;}
  const control='http://127.0.0.1:9206/__closure/';setStatus('正在执行真实会话检查');
  try{
   const a=await phase1Api.exchangeAuth(fields.owner,fields.password);await authAPI.setToken(a.access_token);
   await fetch(control+'arm',{method:'POST'});
   const stale=authAPI.getMe().then(()=>false,error=>error.response?.status===401);
   let held=false;const started=Date.now();
   while(Date.now()-started<10000){held=(await(await fetch(control+'state')).json()).held;if(held)break;await new Promise(resolve=>setTimeout(resolve,50));}
   if(!held)throw Error('Old request not held');
   const b=await phase1Api.exchangeAuth(fields.other,fields.otherPassword);await authAPI.setToken(b.access_token);
   await fetch(control+'release',{method:'POST'});
   if(!await stale)throw Error('Actual old request did not return 401');
   const current=(await authAPI.getMe()).data;
   if(await authAPI.getToken()!==b.access_token||current.username!==fields.other)throw Error('Replacement identity lost');
   if((await phase1Api.listMyApps()).items.length!==0)throw Error('Previous owned data leaked');
   setStatus('迟到401未清除新会话，旧应用未泄漏');
  }catch{setStatus('原生会话检查失败');}finally{setFields({owner:'',password:'',other:'',otherPassword:''});}
 }
 return <View style={{flex:1,padding:24,paddingTop:80,gap:12}}><Text>Internal native session fault acceptance</Text>{Object.keys(fields).map(key=><TextInput key={key} testID={'fault-'+key} secureTextEntry={key.toLowerCase().includes('password')} autoCapitalize="none" value={fields[key as keyof typeof fields]} onChangeText={value=>setFields({...fields,[key]:value})} style={{minHeight:48,borderWidth:1}}/>)}<Pressable testID="fault-run" accessibilityRole="button" onPress={()=>void run()} style={{minHeight:48}}><Text>执行真实会话检查</Text></Pressable><Text testID="fault-status">{status}</Text></View>;
}
