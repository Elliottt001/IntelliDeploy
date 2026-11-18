import {useCallback,useRef,useState} from 'react';
import {useFocusEffect,useRouter} from 'expo-router';
import {Text} from 'react-native';
import AuthSupportPage,{supportStyles as styles} from '../../features/auth/AuthSupportPage';
import {Action} from '../../components/WorkspacePage';
import {authAPI,phase1Api} from '../../services/api';
export default function SettingsScreen(){
 const router=useRouter(),epoch=useRef(0);
 const [user,setUser]=useState<{id:number;username:string}|null>(null),[balance,setBalance]=useState<number|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState('');
 useFocusEffect(useCallback(()=>{
  const request=++epoch.current;setUser(null);setBalance(null);setError('');setLoading(true);
  async function load(){try{if(!await authAPI.getToken())return;const current=(await authAPI.getMe()).data;if(request!==epoch.current)return;setUser(current);const value=await phase1Api.getBalance();if(request===epoch.current)setBalance(value.available_units);}catch{if(request===epoch.current)setError('账号或额度暂时无法读取，请返回重试');}finally{if(request===epoch.current)setLoading(false);}}
  void load();const unsubscribe=authAPI.subscribe(()=>{++epoch.current;setUser(null);setBalance(null);setLoading(false);});
  return()=>{++epoch.current;unsubscribe();};
 },[]));
 async function logout(){try{await authAPI.clearToken();router.replace('/login');}catch{setError('凭证未能清除，请重试退出');}}
 return <AuthSupportPage title="账号与设置">
  <Text style={styles.text}>{loading?'正在读取账号…':user?`当前账号：${user.username}`:'登录后查看账号与额度'}</Text>
  {balance!==null&&<Text style={styles.text}>可用额度：{balance}</Text>}
  {!!error&&<Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
  {user?<><Action label="额度与用量" onPress={()=>router.push('/billing')}/><Action label="退出登录" onPress={()=>void logout()}/></>:<Action label="登录" onPress={()=>router.replace('/login')}/>}
  <Action label="隐私协议" onPress={()=>router.push('/privacy')}/>
  <Text style={styles.text}>第三方登录尚未开放。设置不包含部署凭据或密钥。</Text>
 </AuthSupportPage>;
}
