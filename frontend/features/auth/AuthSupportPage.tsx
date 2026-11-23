import type {PropsWithChildren, ReactElement} from 'react';
import {Stack,useRouter} from 'expo-router';
import {KeyboardAvoidingView,Platform,Pressable,ScrollView,StyleSheet,Text,View,type StyleProp,type ViewStyle,type TextStyle} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {AppBackground,BrandHeader,CircleAction,GlassCard} from '../../components/mobile';
import {mobileFontFamilies} from '../../theme/typography';
type WorkspaceStyles={content:StyleProp<ViewStyle>;actions:StyleProp<ViewStyle>;button:StyleProp<ViewStyle>;buttonText:StyleProp<TextStyle>;title:StyleProp<TextStyle>};
export default function AuthSupportPage({title,children,layout='support',onBack,workspaceStyles,renderScroll}:{title:string;layout?:'support'|'workspace';onBack?:()=>void;workspaceStyles?:WorkspaceStyles;renderScroll?:(header:ReactElement,contentStyle:ViewStyle)=>ReactElement}&PropsWithChildren){
 const router=useRouter(),insets=useSafeAreaInsets();
 const back=<CircleAction testID="support-back" icon="back" accessibilityLabel="返回" style={{minWidth:44,minHeight:44}} onPress={onBack??(()=>router.canGoBack()?router.back():router.replace('/login'))}/>;
 const scrollProps={style:{flex:1},keyboardShouldPersistTaps:'handled' as const,automaticallyAdjustKeyboardInsets:false,keyboardDismissMode:Platform.OS==='ios'?'interactive' as const:'on-drag' as const};
 return <AppBackground testID={layout==='workspace'?'workspace-background':undefined} insets={insets}><Stack.Screen options={{headerShown:false}}/>
  <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':Platform.OS==='android'?'height':undefined}>
   {layout==='workspace'?<ScrollView testID="support-scroll" {...scrollProps} contentContainerStyle={{paddingTop:insets.top+20,paddingBottom:insets.bottom+24}}>
    <View style={workspaceStyles?.content}>
     <BrandHeader testID="workspace-brand-header"/>
     <View style={workspaceStyles?.actions}>{[['新建应用','/chatbot'],['我的应用','/app-gallery'],['应用社区','/community'],['额度与用量','/billing']].map(([label,target])=><Pressable key={target} accessibilityRole="button" accessibilityState={{disabled:false}} style={[workspaceStyles?.button,{minHeight:44,minWidth:44}]} onPress={()=>router.push(target as '/chatbot'|'/app-gallery'|'/community'|'/billing')}><Text style={workspaceStyles?.buttonText}>{label}</Text></Pressable>)}</View>
     <View style={{flexDirection:'row',alignItems:'center',gap:12}}>{back}<Text accessibilityRole="header" style={[workspaceStyles?.title,{flex:1,minWidth:0}]}>{title}</Text></View>{children}
    </View>
   </ScrollView>:<>
   <View style={{flexDirection:'row',alignItems:'center',gap:12,paddingTop:Math.max(44,insets.top)}}>
    {back}<Text testID="support-title" accessibilityRole="header" style={[supportStyles.title,{flex:1,minWidth:0}]}>{title}</Text>
   </View>
   {renderScroll ? <GlassCard style={{flex:1,marginTop:20,marginBottom:insets.bottom+24}}>{renderScroll(<>{children}</>,{padding:20})}</GlassCard> : <ScrollView testID="support-scroll" {...scrollProps} contentContainerStyle={{paddingTop:20,paddingBottom:insets.bottom+24}}>
    <GlassCard style={{padding:20,gap:16}}>{children}</GlassCard>
   </ScrollView>}
   </>}
  </KeyboardAvoidingView>
 </AppBackground>;
}
export const supportStyles=StyleSheet.create({title:{fontFamily:mobileFontFamilies.body,fontSize:20,lineHeight:28,color:'#494A64'},text:{fontFamily:mobileFontFamilies.body,fontSize:14,lineHeight:24,color:'#494A64'},input:{borderWidth:1,borderColor:'#A3B2FF',borderRadius:12,padding:12,minHeight:48,color:'#494A64',fontSize:16},error:{fontSize:14,lineHeight:22,color:'#B42318'}});
