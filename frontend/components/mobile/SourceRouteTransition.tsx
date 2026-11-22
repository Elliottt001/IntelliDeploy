import {sourceRouteNodes} from '../../design/sourceControlMotionEvidence';
import {SharedRouteContext,SourceRouteNode,type SharedNode,type SharedPresentation} from './sourceRouteShared';
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type PropsWithChildren, type ReactNode } from 'react';
import { AppState, PixelRatio, Platform, View, useWindowDimensions } from 'react-native';
import type { SourceMotion } from '../../design/sourceMotionEvidence';
import { captureRoutePresentation, RouteSnapshotView, measureRouteNode, type RouteSnapshot } from './sourceRouteSnapshot';
import { sourceRouteOffsets } from './sourceRouteMotion';
import { useSourceMotion } from './useSourceMotion';
import {createPresentationCache,navigateFromPresentationCache,type CachedRouteTransition,type PresentationKey} from './presentationCache';
import {LiveRouteTransition,type LiveRouteOwnershipChange} from './LiveRouteTransition.native';
export type {LiveRouteOwner} from './LiveRouteTransition.native';
type Navigate=(motion:SourceMotion|null,callback:()=>void,canonicalTarget?:string)=>void;
const Context=createContext<Navigate>((_motion,callback)=>callback());
const ReadinessContext=createContext(true);
export const useSourceRouteReady=()=>useContext(ReadinessContext);
export const useSourceRouteTransition=()=>useContext(Context);
type Transition={motion:SourceMotion;snapshot?:RouteSnapshot;shared?:SharedPresentation[];retained?:CachedRouteTransition;generation:number;canonicalTarget?:string};
const routeFamily=(path?:string)=>path?.startsWith('/chatbot')?'845:3479':path==='/'?'270:26263':undefined;
export function SourceRouteTransition({children,currentPath,onOwnershipChange}:PropsWithChildren<{currentPath?:string;onOwnershipChange?:LiveRouteOwnershipChange}>){
 return Platform.OS==='web'?<LegacySourceRouteTransition currentPath={currentPath}>{children}</LegacySourceRouteTransition>:<LiveRouteTransition currentPath={currentPath} navigationContext={Context} readinessContext={ReadinessContext} onOwnershipChange={onOwnershipChange}>{children}</LiveRouteTransition>;
}
function LegacySourceRouteTransition({children,currentPath}:PropsWithChildren<{currentPath?:string}>){
 const viewport=useWindowDimensions(),root=useRef<View>(null),generation=useRef(0),presentationGeneration=useRef(0),mounted=useRef(true),active=useRef<Transition|null>(null),retired=useRef<RouteSnapshot[]>([]),nodes=useRef(new Map<string,SharedNode>()),rootOrigin=useRef({x:0,y:0});
 const cache=useRef(createPresentationCache()).current,rootKey=useRef<PresentationKey|null>(null),sharedKeys=useRef(new Map<string,PresentationKey>()),layoutRevision=useRef(0),contentRevision=useRef(0),currentRoute=useRef(currentPath??'/');currentRoute.current=currentPath??'/';
 const [nodeRevision,refreshNodes]=useState(0),[presentationReady,setPresentationReady]=useState(Platform.OS==='web');
 const register=useCallback((node:SharedNode)=>{const prior=nodes.current.get(node.key);const family=routeFamily(active.current?.canonicalTarget??currentPath);const priorMeta=prior?sourceRouteNodes[prior.sourceNodeId as keyof typeof sourceRouteNodes]:undefined;const metadata=sourceRouteNodes[node.sourceNodeId as keyof typeof sourceRouteNodes];if(node.live&&family&&metadata?.pageRoot!==family)return()=>{};if(prior?.live&&!node.live&&(!family||priorMeta?.pageRoot===family))return()=>{};nodes.current.set(node.key,node);refreshNodes(n=>n+1);return()=>{if(nodes.current.get(node.key)===node){nodes.current.delete(node.key);refreshNodes(n=>n+1);}};},[currentPath]);
 const retire=useCallback((old:Transition|null)=>{if(old?.retained){old.retained.release();return;}if(old?.snapshot)retired.current.push(old.snapshot);if(old?.shared)retired.current.push(...old.shared.map(node=>node.snapshot));},[]);
 const [transition,setTransition]=useState<Transition|null>(null),[progress,setProgress]=useState(0);
 const api=useSourceMotion(transition?.motion??null);
 const release=useCallback(()=>{api.cancel();const old=active.current;active.current=null;setTransition(null);setProgress(0);retire(old);},[api.cancel,retire]);
 useEffect(()=>{retired.current.splice(0).forEach(snapshot=>snapshot.dispose());},[transition]);
 const priorPath=useRef(currentPath);
 useLayoutEffect(()=>{if(currentPath!==priorPath.current){const previous=priorPath.current??'/';presentationGeneration.current++;cache.invalidateRoute(previous,presentationGeneration.current);rootKey.current=null;sharedKeys.current.clear();const canonical=active.current?.canonicalTarget?.split('?')[0];if(canonical?.startsWith('/')&&currentPath!==canonical){generation.current++;release();}priorPath.current=currentPath;}},[cache,currentPath,release]);
 useLayoutEffect(()=>{
   if(Platform.OS==='web')return;
   let alive=true;const route=currentPath??'/';const generationAtStart=presentationGeneration.current;const revision=++contentRevision.current;const sharedNodes=[...nodes.current.values()];let pending=sharedNodes.length+1,failed=false;
   setPresentationReady(false);rootKey.current=null;sharedKeys.current.clear();
   const complete=(success:boolean)=>{if(!success)failed=true;pending-=1;if(pending===0&&!failed&&alive)setPresentationReady(true);};
   const makeKey=(nodeKey:string):PresentationKey=>({route,nodeKey,generation:generationAtStart,viewportWidth:viewport.width,viewportHeight:viewport.height,dpr:PixelRatio.get(),layoutRevision:layoutRevision.current,contentRevision:revision});
   void Promise.all([measureRouteNode(root),captureRoutePresentation(root)]).then(([bounds,snapshot])=>{if(!alive||presentationGeneration.current!==generationAtStart){snapshot?.dispose();return;}if(!bounds||!snapshot){snapshot?.dispose();complete(false);return;}const key=makeKey('root');cache.publish(key,snapshot,bounds);rootKey.current=key;rootOrigin.current={x:bounds.x,y:bounds.y};complete(true);},()=>complete(false));
   for(const node of sharedNodes)void Promise.all([measureRouteNode(node.ref),captureRoutePresentation(node.ref)]).then(([bounds,snapshot])=>{if(!alive||presentationGeneration.current!==generationAtStart){snapshot?.dispose();return;}if(!bounds||!snapshot){snapshot?.dispose();complete(false);return;}const key=makeKey(node.key);cache.publish(key,snapshot,bounds);sharedKeys.current.set(node.key,key);complete(true);},()=>complete(false));
   return()=>{alive=false;};
 },[cache,currentPath,nodeRevision,viewport.height,viewport.width]);
 const navigate=useCallback<Navigate>((motion,callback,canonicalTarget)=>{
   const expected=++generation.current;
   if(!motion || (!motion.transition?.startsWith('SLIDE_')&&motion.transition!=='SMART_ANIMATE')){release();callback();return;}
   api.cancel();
   if(Platform.OS!=='web'){
     // Readiness belongs to the optional decoration, never the business action.
     try{
       if(!rootKey.current)throw new Error('Missing optional presentation');
       const selected=motion.transition==='SMART_ANIMATE'?[...nodes.current.values()].map(node=>{const key=sharedKeys.current.get(node.key);if(!key)throw new Error('Missing optional shared presentation');return key;}):[];
       const old=active.current;
       navigateFromPresentationCache({cache,rootKey:rootKey.current,sharedKeys:selected,motion,install:retained=>{
         const shared=motion.transition==='SMART_ANIMATE'?retained.shared.map((item,index)=>{const key=selected[index];const node=nodes.current.get(key.nodeKey)!;return {...node,snapshot:item.snapshot,bounds:item.bounds};}):undefined;
         const next:Transition={motion:{...motion},snapshot:motion.transition==='SMART_ANIMATE'?undefined:retained.root.snapshot,shared,retained,generation:expected,canonicalTarget};active.current=next;setProgress(0);setTransition(next);retire(old);
       },callback:()=>{}});
     }catch{release();}
     // Outside the decoration catch: a business exception must not be retried.
     callback();
     return;
   }
   const capture=async()=>{
     if(motion.transition==='SMART_ANIMATE'){
       const origin=await measureRouteNode(root);if(origin)rootOrigin.current={x:origin.x,y:origin.y};
       const shared:SharedPresentation[]=[];
       try{for(const node of nodes.current.values()){
         const family=routeFamily(active.current?.canonicalTarget??currentPath);const metadata=sourceRouteNodes[node.sourceNodeId as keyof typeof sourceRouteNodes];if(node.live&&family&&metadata?.pageRoot!==family)continue;
         const bounds=await measureRouteNode(node.ref);if(!bounds||bounds.width<=0||bounds.height<=0)continue;
         const snapshot=await captureRoutePresentation(node.ref);if(generation.current!==expected||!mounted.current){snapshot?.dispose();shared.splice(0).forEach(node=>node.snapshot.dispose());return {shared};}if(snapshot)shared.push({...node,snapshot,bounds});
       }}catch(error){shared.forEach(node=>node.snapshot.dispose());throw error;}
       return {shared};
     }
     return {snapshot:await captureRoutePresentation(root)??undefined};
   };
   void capture().then(captured=>{
     if(!mounted.current||generation.current!==expected){captured.snapshot?.dispose();captured.shared?.forEach(node=>node.snapshot.dispose());return;}
     const old=active.current;
     const next={motion:{...motion},...captured,generation:expected,canonicalTarget};active.current=next;setProgress(0);setTransition(next);
     retire(old);callback();
   },()=>{if(mounted.current&&generation.current===expected){release();callback();}});
 },[api.cancel,cache,release,retire,currentPath]);
 useEffect(()=>{const id=api.progress.addListener(({value})=>setProgress(value));return()=>api.progress.removeListener(id);},[api.progress]);
 useLayoutEffect(()=>{if(!transition)return;api.start(()=>{if(generation.current===transition.generation)release();});},[api.start,release,transition]);
 useEffect(()=>{mounted.current=true;const subscription=AppState.addEventListener('change',state=>{if(state!=='active'){generation.current++;presentationGeneration.current++;cache.invalidateRoute(currentRoute.current,presentationGeneration.current);rootKey.current=null;sharedKeys.current.clear();release();}else{refreshNodes(value=>value+1);}});return()=>{mounted.current=false;generation.current++;presentationGeneration.current++;subscription.remove();api.cancel();retire(active.current);active.current=null;retired.current.splice(0).forEach(snapshot=>snapshot.dispose());cache.dispose();};},[api.cancel,cache,release,retire]);
 const offsets=transition?sourceRouteOffsets(transition.motion,progress,viewport):{incoming:{x:0,y:0},outgoing:{x:0,y:0}};
 const smart=transition?.motion.transition==='SMART_ANIMATE';
 return <Context.Provider value={navigate}><ReadinessContext.Provider value={presentationReady}><SharedRouteContext.Provider value={{register,previous:transition?.shared??[],progress,smart}}><View ref={root} collapsable={false} pointerEvents="auto" style={{flex:1,overflow:'hidden'}} testID="source-route-presentation" onLayout={()=>{layoutRevision.current++;refreshNodes(value=>value+1);}}>
   <View style={{flex:1,transform:[{translateX:offsets.incoming.x},{translateY:offsets.incoming.y}]}} {...(Platform.OS==='web'?{dataSet:{sourceRouteProgress:String(progress),sourceRouteOwner:transition?.motion.nodeId??'',sourceRouteRawTarget:transition?.motion.targetNodeId??'',sourceRouteCanonicalTarget:transition?.canonicalTarget??''}}: {})}>{children}</View>
   {transition?.snapshot&&<RouteSnapshotView snapshot={transition.snapshot} x={offsets.outgoing.x} y={offsets.outgoing.y} width={viewport.width} height={viewport.height}/>}
   {smart&&transition?.shared?.filter(node=>{const live=nodes.current.get(node.key);const family=routeFamily(transition.canonicalTarget??currentPath);const metadata=live?sourceRouteNodes[live.sourceNodeId as keyof typeof sourceRouteNodes]:undefined;return !live?.live||(family&&metadata?.pageRoot!==family);}).map(node=><SourceRouteNode key={node.key} sourceNodeId={node.sourceNodeId} ghost presentation={node} style={{position:'absolute',left:node.bounds.x-rootOrigin.current.x,top:node.bounds.y-rootOrigin.current.y,width:node.bounds.width,height:node.bounds.height}}/>)}
 </View></SharedRouteContext.Provider></ReadinessContext.Provider></Context.Provider>;
}

export function SourceRouteAction({motion,onPress,canonicalTarget,children}:{motion:SourceMotion;onPress:()=>void;canonicalTarget?:string;children:(onPress:()=>void,ready:boolean)=>ReactNode}){const navigate=useSourceRouteTransition();const ready=useSourceRouteReady();return children(()=>navigate(motion,onPress,canonicalTarget),ready);}
