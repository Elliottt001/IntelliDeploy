import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import {useState} from 'react';
import {Pressable,Text,TextInput,View} from 'react-native';
import {authStorage} from '../../services/authStorage';

/** Internal fixture only. Credentials enter through native fields; tokens never enter UI/logs. */
export default function StorageMigrationFixture(){
 const [account,setAccount]=useState(''),[password,setPassword]=useState(''),[status,setStatus]=useState('等待受控账号输入');
 async function seed(){
  try{
   const response=await fetch((process.env.EXPO_PUBLIC_API_BASE_URL??'http://127.0.0.1:9202')+'/auth/exchange',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({account,password})});
   if(!response.ok)throw Error('Authentication failed');
   const body=await response.json();if(typeof body.access_token!=='string')throw Error('Token missing');
   await authStorage.clearToken();await AsyncStorage.setItem('token',body.access_token);
   if(await SecureStore.getItemAsync('token'))throw Error('Modern token unexpectedly present');
   setStatus('旧凭证已写入，安全存储为空');setAccount('');setPassword('');
  }catch{setStatus('受控迁移准备失败');}
 }
 async function inspect(){
  const legacy=await AsyncStorage.getItem('token'),modern=await SecureStore.getItemAsync('token');
  setStatus(!legacy&&modern?'已迁移：安全凭证存在，旧记录已清理':'迁移尚未通过');
 }
 return <View style={{flex:1,padding:24,paddingTop:80,gap:16,backgroundColor:'#EFF3FF'}}>
  <Text>Internal native storage migration fixture</Text>
  <TextInput testID="migration-account" accessibilityLabel="受控迁移账号" value={account} onChangeText={setAccount} autoCapitalize="none" style={{minHeight:48,borderWidth:1}}/>
  <TextInput testID="migration-password" accessibilityLabel="受控迁移密码" secureTextEntry value={password} onChangeText={setPassword} style={{minHeight:48,borderWidth:1}}/>
  <Pressable testID="migration-seed" accessibilityRole="button" onPress={()=>void seed()} style={{minHeight:48,justifyContent:'center'}}><Text>写入旧存储</Text></Pressable>
  <Pressable testID="migration-inspect" accessibilityRole="button" onPress={()=>void inspect()} style={{minHeight:48,justifyContent:'center'}}><Text>检查原生迁移结果</Text></Pressable>
  <Text testID="migration-status">{status}</Text>
 </View>;
}
