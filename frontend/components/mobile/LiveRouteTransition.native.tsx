import {useCallback, useEffect, useLayoutEffect, useRef, useState, type Context, type PropsWithChildren} from 'react';
import {Animated, AppState, View, useWindowDimensions} from 'react-native';
import type {SourceMotion} from '../../design/sourceMotionEvidence';
import {getSourceMotion} from '../../design/sourceMotionEvidence';
import {motionRecipe, type MotionRecipe} from '../../design/runtime/motionRecipes';
import {sourceRouteNodes} from '../../design/sourceControlMotionEvidence';
import {sampleSourceEasing} from '../../features/navigation/sourceMotionPolicy';
import {nativeTransitionPolicy} from '../../features/navigation/nativeTransitionPolicy';
import {sourceRouteOffsets} from './sourceRouteMotion';
import {NativeLiveRouteContext, type LiveRoutePresentation, type SharedBounds, type SharedNode} from './sourceRouteShared';

type Navigate=(motion:SourceMotion|null,callback:()=>void,canonicalTarget?:string)=>void;
export type LiveRouteOwner={owner:object;from:string;to:string};
export type LiveRouteOwnershipChange=(owner:LiveRouteOwner|null,scope:object)=>void;
type Active=LiveRoutePresentation & {generation:number;target:0|1;recipe:MotionRecipe;startedAt:number;easing:(t:number)=>number;startValue:number};
const keys=new Set<string>([sourceRouteNodes['270:26267'].key,sourceRouteNodes['845:3530'].key]);
const homeRoots=new Set<string>(['270:26263','188:16287','188:16759','266:21147','268:22904','268:23238','268:23572','268:23906']);
const family=(node:SharedNode)=>{const root=sourceRouteNodes[node.sourceNodeId as keyof typeof sourceRouteNodes]?.pageRoot;return root==='845:3479'?'/chatbot':homeRoots.has(root)?'/':null;};
const validBounds=(bounds:SharedBounds)=>Object.values(bounds).every(Number.isFinite)&&bounds.width>0&&bounds.height>0;
const derivative=(easing:(t:number)=>number,t:number)=>{const low=Math.max(0,t-.0001),high=Math.min(1,t+.0001);return high===low?0:(easing(high)-easing(low))/(high-low);};
function recipeCurve(recipe:MotionRecipe,motion:SourceMotion){
 const source={...motion,durationMs:recipe.durationMs,easingType:recipe.curve.type,easingFunction:[...recipe.curve.values]} as SourceMotion;
 return (t:number)=>sampleSourceEasing(source,t);
}

export function LiveRouteTransition({children,currentPath='/',navigationContext:Navigation,readinessContext:Readiness,onOwnershipChange}:PropsWithChildren<{
 currentPath?:string;navigationContext:Context<Navigate>;readinessContext:Context<boolean>;onOwnershipChange?:LiveRouteOwnershipChange;
}>){
 const viewport=useWindowDimensions(),progress=useRef(new Animated.Value(0)).current;
 const owners=useRef(new Map<SharedNode,SharedBounds|null>()),generation=useRef(0),mounted=useRef(true),path=useRef(currentPath);
 const active=useRef<Active|null>(null),[presentation,setPresentation]=useState<Active|null>(null);
 const scope=useRef({}).current,ownershipCallback=useRef(onOwnershipChange);ownershipCallback.current=onOwnershipChange;
 const publishOwnership=useCallback((from?:string,to?:string)=>ownershipCallback.current?.(from&&to?{owner:scope,from,to}:null,scope),[scope]);
 path.current=currentPath;
 const cancel=useCallback(()=>{generation.current++;progress.stopAnimation();active.current=null;setPresentation(null);publishOwnership();},[progress,publishOwnership]);
 const register=useCallback((node:SharedNode)=>{if(!node.live||!keys.has(node.key))return()=>{};owners.current.set(node,null);return()=>{owners.current.delete(node);};},[]);
 const setLayout=useCallback((node:SharedNode,bounds:SharedBounds)=>{
  if(!owners.current.has(node)||!validBounds(bounds))return;
  owners.current.set(node,{...bounds});
  const old=active.current;
  if(old&&family(node)===old.to){
   const prior=old.targetBounds.get(node.key);
   if(prior&&prior.x===bounds.x&&prior.y===bounds.y&&prior.width===bounds.width&&prior.height===bounds.height)return;
   const next={...old,targetBounds:new Map(old.targetBounds).set(node.key,{...bounds})};
   active.current=next;setPresentation(next);
  }
 },[]);
 const begin=useCallback((motion:SourceMotion,targetPath:string,from=path.current)=>{
  const permitted=(from==='/'&&targetPath==='/chatbot'&&motion.targetNodeId==='164:6118'&&motion.event==='ON_CLICK')
    ||(from==='/chatbot'&&targetPath==='/'&&motion.targetNodeId==='266:21147'&&motion.event==='ON_CLICK');
  if(!permitted||!nativeTransitionPolicy(from,targetPath).needsLiveAdapter){cancel();return;}
  const recipe=motionRecipe(motion),base=recipeCurve(recipe,motion);
  const old=active.current,reverse=old?.from===targetPath&&old.to===from;
  const continuing=!!old&&(reverse||(old.from===from&&old.to===targetPath));
  const sourceBounds=new Map<string,SharedBounds>(),targetBounds=new Map<string,SharedBounds>();
  for(const [node,bounds] of owners.current)if(bounds&&keys.has(node.key)){
   if(family(node)===from)sourceBounds.set(node.key,{...bounds});
   if(family(node)===targetPath)targetBounds.set(node.key,{...bounds});
  }
  if(!continuing&&!sourceBounds.size){cancel();return;}
  const expected=++generation.current;
  const next:Active={from:continuing?old!.from:from,to:continuing?old!.to:targetPath,
   sourceBounds:continuing?old!.sourceBounds:sourceBounds,targetBounds:continuing?old!.targetBounds:targetBounds,
   offset:continuing?old!.offset:sourceRouteOffsets(motion,0,viewport).incoming,smart:continuing?old!.smart:motion.transition==='SMART_ANIMATE',
   progress,generation:expected,target:reverse?0:1,recipe,startedAt:performance.now(),easing:base,startValue:0};
  active.current=next;setPresentation(next);
  publishOwnership(from,targetPath);
  // Read native presentation only at an input boundary; never subscribe per frame.
  progress.stopAnimation(value=>{
   if(!mounted.current||generation.current!==expected)return;
   const start=continuing?value:0;
   if(!continuing)progress.setValue(0);
   const curve=next.target===1?base:(t:number)=>1-base(1-t);
   const distance=next.target-start;
   const oldT=old?Math.min(1,Math.max(0,(performance.now()-old.startedAt)/old.recipe.durationMs)):0;
   const velocity=continuing&&old?(old.target-old.startValue)*derivative(old.easing,oldT)/old.recipe.durationMs:0;
   const correction=continuing&&Math.abs(distance)>1e-8?velocity*recipe.durationMs/distance-derivative(curve,0):0;
   const easing=(t:number)=>curve(t)+correction*t*(1-t)*(1-t);
   const running={...active.current!,startedAt:performance.now(),easing,startValue:start};
   active.current=running;
   // Native Animated precomputes timing frames once; transforms run on the UI side.
   Animated.timing(progress,{toValue:next.target,duration:recipe.durationMs,delay:recipe.delayMs,easing,useNativeDriver:true}).start(({finished})=>{
    if(!finished||!mounted.current||generation.current!==expected)return;
    active.current=null;setPresentation(null);publishOwnership();
   });
  });
 },[cancel,progress,publishOwnership,viewport.height,viewport.width]);
 const navigate=useCallback<Navigate>((motion,callback,canonicalTarget)=>{
  const target=canonicalTarget?.split('?')[0];
  try{if(motion&&target)begin(motion,target);else cancel();}catch{cancel();}
  callback();
 },[begin,cancel]);
 const priorPath=useRef(currentPath);
 useLayoutEffect(()=>{
  const old=active.current;
  if(currentPath!==priorPath.current&&old){
   const returning=currentPath===old.from&&old.target===1,forwarding=currentPath===old.to&&old.target===0;
   if(returning||forwarding){
    const motion=getSourceMotion(currentPath==='/'?'845:3503':'188:16337','ON_CLICK');
    if(motion)begin(motion,currentPath,priorPath.current);else cancel();
   }else if(currentPath!==old.to&&currentPath!==old.from)cancel();
  }
  priorPath.current=currentPath;
 },[begin,cancel,currentPath]);
 useEffect(()=>{
  mounted.current=true;
  const subscription=AppState.addEventListener('change',state=>{if(state!=='active')cancel();});
  return()=>{mounted.current=false;generation.current++;subscription.remove();progress.stopAnimation();owners.current.clear();active.current=null;publishOwnership();};
 },[cancel,progress,publishOwnership]);
 const native=useRef({register,setLayout,presentation:null as Active|null});
 const context={...native.current,presentation};
 return <Navigation.Provider value={navigate}><Readiness.Provider value={!!presentation?.targetBounds.size}><NativeLiveRouteContext.Provider value={context}>
  <View testID="source-route-presentation" pointerEvents="auto" style={{flex:1,overflow:'hidden'}}>{children}</View>
 </NativeLiveRouteContext.Provider></Readiness.Provider></Navigation.Provider>;
}
