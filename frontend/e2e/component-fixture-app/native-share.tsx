import {useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import {sharePublicTarget} from '../../services/publicShare';

export default function NativeShareProbe(){
 const [status,setStatus]=useState('waiting');
 async function share(){setStatus('pending');try{setStatus(await sharePublicTarget({kind:'community',title:'IntelliDeploy 广场'}));}catch{setStatus('error');}}
 return <View style={{flex:1,padding:40,paddingTop:100,gap:20}}><Text>Internal native share probe</Text><Pressable testID="native-share-probe" accessibilityRole="button" onPress={()=>void share()} style={{minHeight:48}}><Text>打开系统分享</Text></Pressable><Text testID="native-share-status">{status}</Text></View>;
}
