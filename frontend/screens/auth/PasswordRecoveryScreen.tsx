import {useCallback,useEffect,useRef,useState} from 'react';
import {useFocusEffect,useRouter} from 'expo-router';
import {AppState,Text,TextInput} from 'react-native';
import {ApiError} from '@intellideploy/api-client';
import {Action} from '../../components/WorkspacePage';
import AuthSupportPage,{supportStyles as styles} from '../../features/auth/AuthSupportPage';
import {remainingCooldown,validateRecoveryInput,recoveryAccountKey} from '../../features/auth/recoveryState';
import {authAPI} from '../../services/api';

export default function PasswordRecoveryScreen(){
 const router=useRouter(),busy=useRef(false),active=useRef(false),epoch=useRef(0);
 const [account,setAccount]=useState(''),[code,setCode]=useState(''),[password,setPassword]=useState('');
 const [requested,setRequested]=useState(false),[complete,setComplete]=useState(false),[loading,setLoading]=useState(false);
 const [error,setError]=useState(''),[message,setMessage]=useState('');
 const [retryAt,setRetryAt]=useState(0),[cooldownAccount,setCooldownAccount]=useState(''),[now,setNow]=useState(Date.now());
 const normalizedAccount=recoveryAccountKey(account);
 const wait=normalizedAccount===cooldownAccount?remainingCooldown(retryAt,now):0;
 const validation=validateRecoveryInput(code,password);
 useFocusEffect(useCallback(()=>{
  active.current=true;
  return()=>{
   active.current=false;++epoch.current;busy.current=false;
   setCode('');setPassword('');setRequested(false);setComplete(false);setLoading(false);setError('');setMessage('');
  };
 },[]));
 useEffect(()=>{
  let timer:ReturnType<typeof setInterval>|undefined;
  const update=()=>{
   if(active.current)setNow(Date.now());
   if(Date.now()>=retryAt&&timer){clearInterval(timer);timer=undefined;}
  };
  const configure=(state:string|null)=>{
   if(timer){clearInterval(timer);timer=undefined;}
   update();
   if(state==='active'&&normalizedAccount===cooldownAccount&&retryAt>Date.now())timer=setInterval(update,1000);
  };
  configure(AppState.currentState);
  const subscription=AppState.addEventListener('change',configure);
  return()=>{if(timer)clearInterval(timer);subscription.remove();};
 },[retryAt,cooldownAccount,normalizedAccount]);
 const alive=(ticket:number)=>active.current&&ticket===epoch.current;
 async function sendCode(){
  if(busy.current||!active.current||complete||!account.trim()||wait>0)return;
  const ticket=++epoch.current;busy.current=true;setLoading(true);setError('');
  try{
   const result=await authAPI.requestPasswordRecovery(account.trim());
   if(!alive(ticket))return;
   setRequested(true);setCode('');setMessage(result.message);
   setCooldownAccount(normalizedAccount);setRetryAt(Date.now()+60000);setNow(Date.now());
  }catch(exc){
   if(!alive(ticket))return;
   if(exc instanceof ApiError&&exc.status===429){setCooldownAccount(normalizedAccount);setRetryAt(Date.now()+(exc.retryAfterSeconds??60)*1000);setNow(Date.now());}
   setError(exc instanceof Error?exc.message:'恢复未完成，请稍后重试');
  }finally{if(alive(ticket)){busy.current=false;setLoading(false);}}
 }
 async function confirm(){
  if(busy.current||!active.current||!requested||complete)return;
  if(validation){setError(validation);return;}
  const ticket=++epoch.current;busy.current=true;setLoading(true);setError('');
  try{
   const previousToken=await authAPI.getToken();let ownsSession=false;
   if(previousToken){
    try{const user=(await authAPI.getMe()).data;ownsSession=user.username===account.trim()||Boolean(user.email&&recoveryAccountKey(user.email)===normalizedAccount);}
    catch{/* Recovery remains usable when the existing session is unavailable. */}
   }
   if(!alive(ticket))return;
   await authAPI.confirmPasswordRecovery(account.trim(),code,password);
   if(!alive(ticket))return;
   setCode('');setPassword('');setRequested(false);setComplete(true);setMessage('密码已重置，请使用新密码登录');
   try{
    if(alive(ticket)&&ownsSession)await authAPI.clearTokenIfCurrent(previousToken);
   }catch{if(alive(ticket))setError('密码已重置，但本机凭证未能清除，请重试退出登录');}
  }catch(exc){if(alive(ticket))setError(exc instanceof Error?exc.message:'恢复未完成，请稍后重试');}
  finally{if(alive(ticket)){busy.current=false;setLoading(false);}}
 }
 function modifyAccount(){
  ++epoch.current;busy.current=false;setLoading(false);setRequested(false);setComplete(false);
  setCode('');setPassword('');setMessage('');setError('');
 }
 function cancel(){modifyAccount();router.replace('/login');}
 return <AuthSupportPage title="找回密码">
  <Text style={styles.text}>通过邮箱的单次验证码恢复密码。手机号仍可登录，当前不提供短信恢复。新密码需为 8–72 个 UTF-8 字节。</Text>
  <TextInput testID="recovery-account" accessibilityLabel="恢复账号" placeholder="邮箱或已绑定邮箱的用户名" autoCapitalize="none" autoCorrect={false}
   editable={!requested&&!loading&&!complete} value={account} onChangeText={value=>{setAccount(value);setError('');}} style={styles.input}/>
  {requested&&<>
   <TextInput testID="recovery-code" accessibilityLabel="验证码" keyboardType="number-pad" maxLength={8} editable={!loading}
    value={code} onChangeText={value=>{setCode(value);setError('');}} placeholder="8 位验证码" style={styles.input}/>
   <TextInput testID="recovery-password" accessibilityLabel="新密码" secureTextEntry autoCapitalize="none" autoCorrect={false} editable={!loading}
    value={password} onChangeText={value=>{setPassword(value);setError('');}} onSubmitEditing={()=>void confirm()} placeholder="新密码" style={styles.input}/>
   {!!(code||password)&&validation&&<Text testID="recovery-validation-hint" style={styles.text}>{validation}</Text>}
  </>}
  {!!message&&<Text accessibilityLiveRegion="polite" style={styles.text}>{message}</Text>}
  {!!error&&<Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
  {wait>0&&!complete&&<Text testID="recovery-cooldown" style={styles.text}>{wait} 秒后可重新获取验证码</Text>}
  {!complete&&<Action testID={requested?'recovery-confirm':'recovery-request'} label={loading?'正在处理…':requested?'验证并重置密码':'获取验证码'}
   disabled={loading||!account.trim()||(requested?Boolean(validation):wait>0)} onPress={()=>void(requested?confirm():sendCode())}/>}
  {requested&&<>
   <Action testID="recovery-resend" label="重新获取验证码" disabled={loading||wait>0} onPress={()=>void sendCode()}/>
   <Action label="修改恢复账号" disabled={loading} onPress={modifyAccount}/>
  </>}
  <Action label="返回登录" onPress={cancel}/>
 </AuthSupportPage>;
}
