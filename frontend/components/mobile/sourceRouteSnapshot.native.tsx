import type { RefObject } from 'react';
import type { View } from 'react-native';
import { Canvas, Image, makeImageFromView, type SkImage } from '@shopify/react-native-skia';
export type RouteSnapshot={image:SkImage;dispose:()=>void};
export async function captureNativeViewImage(root:RefObject<View|null>):Promise<SkImage|null>{
 if(!root.current)return null;
 const view=root.current;
 for(let attempt=0;attempt<3;attempt++){
  const bounds=await measureRouteNode(root);
  if(root.current!==view||!bounds||bounds.width<=0||bounds.height<=0)return null;
  try{
   const image=await makeImageFromView(root);
   if(root.current!==view){image?.dispose();return null;}
   if(image)return image;
  }catch(error){if(attempt===2)throw error;}
  if(attempt<2)await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
 }
 return null;
}
export async function captureRoutePresentation(root:RefObject<View|null>):Promise<RouteSnapshot|null>{
 const image=await captureNativeViewImage(root);
 let disposed=false;
 return image?{image,dispose:()=>{if(!disposed){disposed=true;image.dispose();}}}:null;
}
export async function captureScopedRoutePresentation(root:RefObject<View|null>,owner:{kind:'local-effect'|'audit';isCurrent():boolean}):Promise<{status:'captured'|'failed'|'stale';snapshot?:RouteSnapshot;release():void}>{
 if(!owner.isCurrent())return {status:'stale',release(){}};
 try{
  const snapshot=await captureRoutePresentation(root);
  if(!owner.isCurrent()){snapshot?.dispose();return {status:'stale',release(){}};}
  return {status:snapshot?'captured':'failed',snapshot:snapshot??undefined,release:()=>snapshot?.dispose()};
 }catch{return {status:owner.isCurrent()?'failed':'stale',release(){}};}
}
export function RouteSnapshotView({snapshot,x,y,width,height}:{snapshot:RouteSnapshot;x:number;y:number;width:number;height:number}){
 return <Canvas pointerEvents="none" accessibilityElementsHidden style={{position:'absolute',left:x,top:y,width,height}}><Image image={snapshot.image} x={0} y={0} width={width} height={height} fit="fill"/></Canvas>;
}

export async function measureRouteNode(ref:RefObject<View|null>):Promise<{x:number;y:number;width:number;height:number}|null>{return new Promise(resolve=>{if(!ref.current){resolve(null);return;}ref.current.measureInWindow((x,y,width,height)=>resolve({x,y,width,height}));});}
