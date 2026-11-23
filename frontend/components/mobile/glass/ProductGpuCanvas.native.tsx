import {useEffect,useMemo,useRef,useState} from 'react';
import {PixelRatio,View} from 'react-native';
import {Canvas,Image,Skia,type SkRuntimeEffect} from '@shopify/react-native-skia';
import type {FigmaTreeNode} from '../FigmaTree';
import {useLiveGlassBackdrop,type CaptureLayer} from './LiveGlassBackdrop.native';
import {productGpuScene,createProductGpuResources} from './productGpuScene';
type Matrix=readonly [number,number,number,number,number,number];
const multiply=(l:Matrix,r:Matrix):Matrix=>[l[0]*r[0]+l[2]*r[1],l[1]*r[0]+l[3]*r[1],l[0]*r[2]+l[2]*r[3],l[1]*r[2]+l[3]*r[3],l[0]*r[4]+l[2]*r[5]+l[4],l[1]*r[4]+l[3]*r[5]+l[5]];
function padding(node:FigmaTreeNode,parent:Matrix,root=false):number{
 const t=node.transform,m=root?parent:multiply(parent,[t.m00,t.m10,t.m01,t.m11,t.m02,t.m12]),scale=Math.max(Math.hypot(m[0],m[1]),Math.hypot(m[2],m[3]));
 return Math.max(0,...node.effects.filter(e=>e.type==='GLASS'&&e.visible!==false).map(e=>((e.radius??0)*1.5+Math.abs((e.refractionRadius??0)*(e.refractionIntensity??0))*(1+Math.abs(e.chromaticAberration??0))+Math.abs(e.reflectionDistance??0))*scale),...node.children.map(child=>padding(child,m)));
}
/** Native Canvas owns all GPU work. No shared offscreen GPU context runs on JS. */
export function ProductGpuCanvas({node,width,height,sourceHeight,viewBoxY,revision}:{revision:object;node:FigmaTreeNode;width:number;height:number;sourceHeight:number;viewBoxY:number}){
 const ref=useRef<View>(null),[layoutWidth,setWidth]=useState(width),[origins,setOrigins]=useState<ReadonlyMap<View,{x:number;y:number}>>(new Map());
 const [leased,setLeased]=useState<readonly CaptureLayer[]>([]);
 const {layers,appState}=useLiveGlassBackdrop(),generation=useRef(0),effects=useRef(new Map<string,SkRuntimeEffect>()),dpr=PixelRatio.get();
 useEffect(()=>{
  const inputs:CaptureLayer[]=[], releases:(()=>void)[]=[];
  if(appState==='active')for(const layer of layers){
   try {const loan=layer.borrow?.();if(loan){inputs.push(layer);releases.push(()=>loan.release());}}
   catch { /* A retired publication must not be sampled. */ }
  }
  setLeased(inputs);
  return()=>releases.forEach(release=>release());
 },[appState,layers]);
 useEffect(()=>{const token=++generation.current;let pending=layers.length;const next=new Map<View,{x:number;y:number}>();
  if(!pending){setOrigins(next);return;}
  ref.current?.measureInWindow((x,y)=>layers.forEach(layer=>layer.root.measureInWindow((rx,ry)=>{if(token!==generation.current)return;next.set(layer.root,{x:rx-x,y:ry-y});if(--pending===0)setOrigins(next);})));return()=>{generation.current++;};
 },[layers,layoutWidth,height]);
 const world:Matrix=[layoutWidth/width,0,0,height/sourceHeight,0,-viewBoxY*height/sourceHeight],pad=Math.ceil(padding(node,world,true));
 const templates=useMemo(()=>createProductGpuResources().templates,[revision]);
 const content=useMemo(()=>{
  // Per-frame HostObjects live only as long as the Canvas command props that
  // reference them. Immutable effects remain bounded by the two folder surfaces.
  const resources=createProductGpuResources();resources.effects=effects.current;resources.templates=templates;
  return productGpuScene(Skia,node,resources,[world[0],world[1],world[2],world[3],world[4]+pad,world[5]+pad]);
 },[node,layoutWidth,height,sourceHeight,viewBoxY,pad,templates]);
 return <View ref={ref} collapsable={false} pointerEvents="none" accessibilityElementsHidden style={{width:'100%',height,overflow:'hidden'}} onLayout={event=>setWidth(event.nativeEvent.layout.width)}>
  <Canvas style={{position:'absolute',left:-pad,top:-pad,width:layoutWidth+pad*2,height:height+pad*2}}>
   {(appState==='active'?leased:[]).filter(layer=>layers.includes(layer)&&origins.has(layer.root)).map((layer,index)=><Image key={index} image={layer.image} x={origins.get(layer.root)!.x+pad} y={origins.get(layer.root)!.y+pad} width={layer.image.width()/dpr} height={layer.image.height()/dpr} fit="fill"/>)}
   {content}
  </Canvas>
 </View>;
}
