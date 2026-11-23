import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState,type RefObject} from 'react';
import {PixelRatio,View,StyleSheet} from 'react-native';
import {Canvas,Image,Skia,SkiaPictureView,type CanvasRef,type SkImage,type SkSurface,type SkPicture} from '@shopify/react-native-skia';
import {useSharedValue} from 'react-native-reanimated';
import type {FigmaVectorLayer} from '../../design/figmaComponentEvidence';
import type {FigmaSourceEffect} from './FigmaEffects';
import {glassEvidence} from '../../design/glassEvidence';
import {useLiveGlassBackdrop} from './glass/LiveGlassBackdrop.native';
import {disposeNativeGroupCaches} from './glass/nativeGroupScene';
import {compileNativeGroupScene} from './glass/compiledNativeScene.native';
import {createNativeSceneController,type NativeSceneMetrics} from './glass/nativeSceneController.native';
import type {FigmaTreeNode} from './FigmaTree';
let mountedSourceScenes=0;
export type SceneMatrix=readonly [number,number,number,number,number,number];
export const identity:SceneMatrix=[1,0,0,1,0,0];
export function sceneMatrix(text?:string):SceneMatrix{return (text?.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi)?.map(Number)??identity) as unknown as SceneMatrix;}
const multiply=(l:SceneMatrix,r:SceneMatrix):SceneMatrix=>[l[0]*r[0]+l[2]*r[1],l[1]*r[0]+l[3]*r[1],l[0]*r[2]+l[2]*r[3],l[1]*r[2]+l[3]*r[3],l[0]*r[4]+l[2]*r[5]+l[4],l[1]*r[4]+l[3]*r[5]+l[5]];
export type SceneLayer=Omit<FigmaVectorLayer,'paint'|'sourceEffects'> & {sourceEffects?:readonly FigmaSourceEffect[];sourceSize?:{x:number;y:number};paint?:{type:string;transform?:string;gradientStops?:readonly {color?:string;opacity:number;position:number}[]}};
export function NativeFigmaScene({geometry,width,height,transform,node,testID,sourceHeight,viewBoxY=0,canvasRef,onImage,onMetrics,surfaceOnly=false}:{geometry?:readonly SceneLayer[];width:number;height:number;transform?:string;node?:FigmaTreeNode;testID?:string;sourceHeight?:number;viewBoxY?:number;surfaceOnly?:boolean;canvasRef?:RefObject<CanvasRef|null>;onImage?:(image:SkImage)=>void;onMetrics?:(metrics:{compositionMs:number;resources:{created:number;released:number;live:number}})=>void}){
 useEffect(()=>{mountedSourceScenes++;return()=>{if(--mountedSourceScenes===0)disposeNativeGroupCaches();};},[]);
 const ref=useRef<View>(null),[layoutWidth,setLayoutWidth]=useState(width),[origins,setOrigins]=useState<ReadonlyMap<View,{x:number;y:number}>>(new Map());const {layers,sceneCommits,nodeIds,appState}=useLiveGlassBackdrop();const generation=useRef(0);
 const pictureView=useRef<SkiaPictureView|null>(null),[nativeViewId,setNativeViewId]=useState<number|null>(null);
 const pendingScenes=useRef(new Map<number,{finish:()=>void;releases:Array<()=>void>}>());
 const attachPicture=useCallback((view:SkiaPictureView|null)=>{pictureView.current=view;setNativeViewId(view?.nativeId??null);},[]);
 const onSettled=useCallback((event:{generation:number;outcome:'composed'|'discarded'})=>{const pending=pendingScenes.current.get(event.generation);if(!pending)return;pendingScenes.current.delete(event.generation);for(const release of pending.releases)release();pending.finish();},[]);
 useEffect(()=>{if(sceneCommits)return;const token=++generation.current;let pending=layers.length;const input=new Map<View,{x:number;y:number}>();
  if(!pending)return;ref.current?.measureInWindow((x,y)=>layers.forEach(l=>l.root.measureInWindow((rx,ry)=>{if(token!==generation.current)return;input.set(l.root,{x:rx-x,y:ry-y});if(--pending===0)setOrigins(input);})));return()=>{generation.current++;};
 },[layers,layoutWidth,height,sceneCommits]);
 const scale:SceneMatrix=[layoutWidth/width,0,0,sourceHeight?height/sourceHeight:1,0,-viewBoxY*(sourceHeight?height/sourceHeight:1)];
 const world=node?scale:multiply(scale,sceneMatrix(transform));
 const tree=useMemo(()=>node??geometryTree(geometry??[],width,height),[node,JSON.stringify(geometry),width,height]);
 const worldKey=JSON.stringify(world),dpr=PixelRatio.get();
 const compiled=useMemo(()=>compileNativeGroupScene(Skia,tree,{width:layoutWidth,height,dpr,world,includeBackdrop:!surfaceOnly}),[tree,layoutWidth,height,dpr,worldKey,surfaceOnly]);
 const image=useSharedValue<SkImage|null>(null),surface=useSharedValue<SkSurface|null>(null),requestedGeneration=useSharedValue(0),publishedGeneration=useSharedValue(0),picture=useSharedValue<SkPicture|null>(null);
 const publish=useCallback((next:SkImage,metrics:NativeSceneMetrics)=>{try{onMetrics?.(metrics);onImage?.(next);}finally{next.dispose();}},[onImage,onMetrics]);
 const diagnosticPublish=onImage||onMetrics?publish:undefined;
 const sourceId=tree.sourceNodeId;
 const onTiming=useCallback((durationMs:number)=>console.info('MOBILE_NATIVE_COMPOSITION '+JSON.stringify({sourceId,durationMs})),[sourceId]);
 const timing=process.env.EXPO_PUBLIC_MOBILE_PERFORMANCE_TRACE==='1'?onTiming:undefined;
 const controller=useMemo(()=>createNativeSceneController({image,surface,requestedGeneration,publishedGeneration,program:compiled.program,onPublish:diagnosticPublish,onTiming:timing,...(sceneCommits?{onSettled,nativeViewId:nativeViewId??undefined,picture}:{})}),[diagnosticPublish,image,publishedGeneration,requestedGeneration,surface,timing,!!sceneCommits,nativeViewId,onSettled,picture]);
 useEffect(()=>{if(sceneCommits)return;const backdrops=layers.filter(l=>origins.has(l.root)).map(l=>({image:l.image,...origins.get(l.root)!,width:l.image.width()/dpr,height:l.image.height()/dpr}));controller.update(backdrops,++generation.current,compiled.program);},[compiled.program,controller,dpr,layers,origins,sceneCommits]);
 useLayoutEffect(()=>{
  if(!sceneCommits||nativeViewId===null||!ref.current)return;
  if(appState!=='active'){requestedGeneration.value=++generation.current;return;}
  if(nodeIds.length!==layers.length||nodeIds.some((id,index)=>layers[index]?.id!==id))return;
  const token=++generation.current,finish=sceneCommits.begin();let submitted=false,cancelled=false;
  const loans=layers.map(layer=>layer.borrow?.()).filter(Boolean);
  const releases=loans.map(loan=>()=>loan!.release());
  const complete=()=>{for(const release of releases)release();finish();};
  ref.current.measureInWindow((x,y)=>{
   if(cancelled){complete();return;}
   let remaining=layers.length;const backdrops:Array<{image:SkImage;x:number;y:number;width:number;height:number}>=[];
   const submit=()=>{if(cancelled){complete();return;}submitted=true;pendingScenes.current.set(token,{finish,releases});controller.update(backdrops,token,compiled.program);};
   if(!remaining){submit();return;}
   const positions=new Map<View,{x:number;y:number}>();
   for(const layer of layers)layer.root.measureInWindow((rx,ry)=>{positions.set(layer.root,{x:rx-x,y:ry-y});if(--remaining===0){for(const input of layers)backdrops.push({image:input.image,...positions.get(input.root)!,width:input.image.width()/dpr,height:input.image.height()/dpr});submit();}});
  });
  return()=>{cancelled=true;if(!submitted)complete();};
 },[sceneCommits,nativeViewId,controller,compiled.program,dpr,layers,layoutWidth,height,appState,nodeIds.join('\0')]);
 useLayoutEffect(()=>{
  if(!canvasRef||!sceneCommits||nativeViewId===null)return;
  canvasRef.current={makeImageSnapshot:(rect)=>SkiaViewApi.makeImageSnapshot(nativeViewId,rect),makeImageSnapshotAsync:(rect)=>SkiaViewApi.makeImageSnapshotAsync(nativeViewId,rect),redraw:()=>pictureView.current?.redraw(),getNativeId:()=>nativeViewId,measure:done=>ref.current?.measure(done),measureInWindow:done=>ref.current?.measureInWindow(done)} as CanvasRef;
  return()=>{canvasRef.current=null;};
 },[canvasRef,sceneCommits,nativeViewId]);
 useEffect(()=>()=>controller.dispose(),[controller]);
 useEffect(()=>()=>compiled.dispose(),[compiled]);
 // Canvas defaults to p3; preserve its native color-space property in the
 // direct picture view (the public PictureView typings omit this native prop).
 return <View ref={ref} collapsable={false} testID={testID} pointerEvents="none" accessibilityElementsHidden style={{width:'100%',height}} onLayout={e=>setLayoutWidth(e.nativeEvent.layout.width)}>{sceneCommits?<SkiaPictureView ref={attachPicture} {...{colorSpace:'p3'}} style={StyleSheet.absoluteFill}/>:<Canvas ref={canvasRef} style={StyleSheet.absoluteFill}><Image image={controller.image} x={0} y={0} width={layoutWidth} height={height}/></Canvas>}</View>;
}
function geometryTree(geometry:readonly SceneLayer[],width:number,height:number):FigmaTreeNode{
 const base={size:{x:width,y:height},transform:{m00:1,m01:0,m02:0,m10:0,m11:1,m12:0},opacity:1,visible:true,clipsContent:false,mask:false,booleanOperation:false,maskPaths:[],effects:[],geometry:[],children:[]} satisfies Omit<FigmaTreeNode,'sourceNodeId'>;
 const groups:SceneLayer[][]=[];for(const l of geometry){const previous=groups.at(-1);if(previous&&previous[0].sourceNodeId===l.sourceNodeId&&previous[0].transform===l.transform&&JSON.stringify(previous[0].sourceEffects)===JSON.stringify(l.sourceEffects))previous.push(l);else groups.push([l]);}
 return {...base,sourceNodeId:'native-source-root',children:groups.map(layers=>{const l=layers[0],source=glassEvidence[l.sourceNodeId],m=sceneMatrix(l.transform);return {...base,sourceNodeId:l.sourceNodeId,size:source?.size??l.sourceSize??base.size,transform:{m00:m[0],m10:m[1],m01:m[2],m11:m[3],m02:m[4],m12:m[5]},effects:l.sourceEffects??source?.effects??[],geometry:layers.map(l=>({...l,transform:undefined,sourceEffects:[]})) as unknown as FigmaTreeNode['geometry']};})};
}
