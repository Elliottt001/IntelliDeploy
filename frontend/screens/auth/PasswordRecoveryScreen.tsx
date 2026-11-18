import {useRef,useState} from 'react';
import {useRouter} from 'expo-router';
import {Text,TextInput} from 'react-native';
import {Action} from '../../components/WorkspacePage';
import AuthSupportPage,{supportStyles as styles} from '../../features/auth/AuthSupportPage';
import {authAPI} from '../../services/api';
export default function PasswordRecoveryScreen(){
 const router=useRouter(),busy=useRef(false);
 const [account,setAccount]=useState(''),[code,setCode]=useState(''),[password,setPassword]=useState('');
 const [requested,setRequested]=useState(false),[loading,setLoading]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 async function submit(){
  if(busy.current)return;busy.current=true;setLoading(true);setError('');
  try{
   if(requested){await authAPI.confirmPasswordRecovery(account.trim(),code.trim(),password);await authAPI.clearToken();setMessage('密码已重置，请使用新密码登录');setRequested(false);setCode('');setPassword('');}
   else{const result=await authAPI.requestPasswordRecovery(account.trim());setMessage(result.message);setRequested(true);}
  }catch(exc){setError(exc instanceof Error?exc.message:'恢复未完成，请稍后重试');}
  finally{busy.current=false;setLoading(false);}
 }
 return <AuthSupportPage title="找回密码">
  <Text style={styles.text}>通过账号联系方式的单次验证码恢复密码。密码需为 8–72 个 UTF-8 字节。</Text>
  <TextInput testID="recovery-account" accessibilityLabel="恢复账号" placeholder="手机号或邮箱" autoCapitalize="none" editable={!requested&&!loading} value={account} onChangeText={setAccount} style={styles.input}/>
  {requested&&<><TextInput testID="recovery-code" accessibilityLabel="验证码" keyboardType="number-pad" value={code} onChangeText={setCode} placeholder="8 位验证码" style={styles.input}/><TextInput testID="recovery-password" accessibilityLabel="新密码" secureTextEntry value={password} onChangeText={setPassword} placeholder="新密码" style={styles.input}/></>}
  {!!message&&<Text accessibilityLiveRegion="polite" style={styles.text}>{message}</Text>}
  {!!error&&<Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
  <Action testID={requested?'recovery-confirm':'recovery-request'} label={loading?'正在处理…':requested?'验证并重置密码':'获取验证码'} disabled={loading||!account.trim()||(requested&&(!code||!password))} onPress={()=>void submit()}/>
  {requested&&<Action label="修改恢复账号" disabled={loading} onPress={()=>{setRequested(false);setCode('');setMessage('');}}/>}
  <Action label="返回登录" onPress={()=>router.replace('/login')}/>
 </AuthSupportPage>;
}
