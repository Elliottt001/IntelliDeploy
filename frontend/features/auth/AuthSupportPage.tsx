import type {PropsWithChildren} from 'react';
import {Stack,useRouter} from 'expo-router';
import {KeyboardAvoidingView,Platform,ScrollView,StyleSheet,Text,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {AppBackground,CircleAction,GlassCard} from '../../components/mobile';
import {mobileFontFamilies} from '../../theme/typography';
export default function AuthSupportPage({title,children}:{title:string}&PropsWithChildren){
 const router=useRouter(),insets=useSafeAreaInsets();
 return <AppBackground insets={insets}><Stack.Screen options={{headerShown:false}}/>
  <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':undefined}>
   <View style={{flexDirection:'row',alignItems:'center',gap:12,paddingTop:Math.max(44,insets.top)}}>
    <CircleAction testID="support-back" icon="back" accessibilityLabel="返回" onPress={()=>router.canGoBack()?router.back():router.replace('/login')}/><Text testID="support-title" accessibilityRole="header" style={[supportStyles.title,{flex:1,minWidth:0}]}>{title}</Text>
   </View>
   <ScrollView testID="support-scroll" style={{flex:1}} keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingTop:20,paddingBottom:insets.bottom+24}}>
    <GlassCard style={{padding:20,gap:16}}>{children}</GlassCard>
   </ScrollView>
  </KeyboardAvoidingView>
 </AppBackground>;
}
export const supportStyles=StyleSheet.create({title:{fontFamily:mobileFontFamilies.body,fontSize:20,lineHeight:28,color:'#494A64'},text:{fontFamily:mobileFontFamilies.body,fontSize:14,lineHeight:24,color:'#494A64'},input:{borderWidth:1,borderColor:'#A3B2FF',borderRadius:12,padding:12,minHeight:48,color:'#494A64',fontSize:16},error:{fontSize:14,lineHeight:22,color:'#B42318'}});
