import {Platform,Share} from 'react-native';
import * as Linking from 'expo-linking';
export type PublicShareTarget={kind:'community'|'ranking'|'publication';publicationId?:string;title:string};
export type PublicShareResult='shared'|'dismissed'|'unsupported';
export function publicShareUrl(target:PublicShareTarget):string{
 let path='/community';
 if(target.kind==='ranking')path='/store/ranking';
 if(target.kind==='publication'){
  if(!target.publicationId||!/^[-A-Za-z0-9_]+$/.test(target.publicationId))throw Error('没有可打开的公开入口');
  path='/community/'+encodeURIComponent(target.publicationId);
 }
 return Platform.OS==='web'?new URL(path,window.location.origin).href:Linking.createURL(path,{scheme:'intellideploy'});
}
export async function sharePublicTarget(target:PublicShareTarget):Promise<PublicShareResult>{
 const url=publicShareUrl(target);
 try{
  if(Platform.OS==='web'){
   if(!navigator.share)return 'unsupported';
   await navigator.share({title:target.title,text:target.title,url});return 'shared';
  }
  const result=await Share.share({title:target.title,message:target.title+'\n'+url,url});
  return result.action===Share.dismissedAction?'dismissed':'shared';
 }catch(error){if(error instanceof Error&&error.name==='AbortError')return 'dismissed';throw error;}
}
