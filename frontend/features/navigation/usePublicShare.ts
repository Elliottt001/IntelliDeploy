import {useRef,useState,useEffect} from 'react';
import {sharePublicTarget,publicShareUrl,type PublicShareTarget} from '../../services/publicShare';
export function usePublicShare(){
 const [feedback,setFeedback]=useState(''),busy=useRef(false),mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 async function share(target:PublicShareTarget){
  if(busy.current)return;busy.current=true;setFeedback('');
  try{const result=await sharePublicTarget(target);if(mounted.current&&result==='unsupported')setFeedback('当前浏览器不支持系统分享，可复制公开链接：'+publicShareUrl(target));}
  catch(error){if(mounted.current)setFeedback(error instanceof Error?error.message:'分享未完成，请重试');}
  finally{busy.current=false;}
 }
 return {share,feedback};
}
