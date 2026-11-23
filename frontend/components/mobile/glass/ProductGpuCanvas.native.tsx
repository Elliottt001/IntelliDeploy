import {useCallback,useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {PixelRatio,View} from 'react-native';
import {BackdropFilter,Blur,Canvas,Group,Image,Paint,Path,RuntimeShader,Skia,usePathValue,type SkRuntimeEffect} from '@shopify/react-native-skia';
import Animated,{useAnimatedStyle,useDerivedValue,type SharedValue} from 'react-native-reanimated';
import type {FigmaTreeNode} from '../FigmaTree';
import {useLiveGlassBackdrop,type CaptureLayer} from './LiveGlassBackdrop.native';
import {createRetainedResourceBudget} from './nativeFrameResources';
import {productGpuScene,createProductGpuResources,interpolateProductMatrix,productMatrixValues,productUniforms,type ProductPoseBinder,type Matrix} from './productGpuScene';
const multiply=(l:Matrix,r:Matrix):Matrix=>[l[0]*r[0]+l[2]*r[1],l[1]*r[0]+l[3]*r[1],l[0]*r[2]+l[2]*r[3],l[1]*r[2]+l[3]*r[3],l[0]*r[4]+l[2]*r[5]+l[4],l[1]*r[4]+l[3]*r[5]+l[5]];
function padding(node:FigmaTreeNode,parent:Matrix,root=false):number{
 const t=node.transform,m=root?parent:multiply(parent,[t.m00,t.m10,t.m01,t.m11,t.m02,t.m12]),scale=Math.max(Math.hypot(m[0],m[1]),Math.hypot(m[2],m[3]));
 return Math.max(0,...node.effects.filter(e=>e.type==='GLASS'&&e.visible!==false).map(e=>((e.radius??0)*1.5+Math.abs((e.refractionRadius??0)*(e.refractionIntensity??0))*(1+Math.abs(e.chromaticAberration??0))+Math.abs(e.reflectionDistance??0))*scale),...node.children.map(child=>padding(child,m)));
}
type Motion={progress:SharedValue<number>;scale:number;endTransforms:ProductPoseBinder['endTransforms'];fadeIds:ProductPoseBinder['fadeIds']};
type MotionPathProps=Omit<Parameters<ProductPoseBinder['path']>[0],'key'>&{progress:Motion['progress']};
function MotionPath({from,to,progress,path,color,opacity,shader}:MotionPathProps){
 const matrix=useDerivedValue(()=>productMatrixValues(interpolateProductMatrix(from,to,progress.value)));
 return <Path path={path} matrix={matrix} color={color} opacity={opacity} antiAlias>{shader}</Path>;
}
function MotionGlass({from,to,progress,clip,source,radius}:Omit<Parameters<ProductPoseBinder['glass']>[0],'key'>&{progress:Motion['progress']}){
 const pose=useDerivedValue(()=>interpolateProductMatrix(from,to,progress.value));
 const worldClip=usePathValue(path=>{'worklet';path.transform(Skia.Matrix(productMatrixValues(pose.value)));},clip);
 const uniforms=useDerivedValue(()=>productUniforms(pose.value));
 const blur=useDerivedValue(()=>radius*Math.hypot(pose.value[0],pose.value[1]));
 return <BackdropFilter clip={worldClip} filter={<RuntimeShader source={source} uniforms={uniforms}>{radius>0&&<Blur blur={blur} mode="clamp"/>}</RuntimeShader>}/>;
}
function MotionOpacity({progress,children}:{progress:Motion['progress'];children:ReactNode}){
 const opacity=useDerivedValue(()=>Math.max(0,Math.min(1,progress.value)));
 return <Group layer={<Paint opacity={opacity}/>}>{children}</Group>;
}
function MotionCapture({layer,x,y,pad,dpr,motion}:{layer:CaptureLayer;x:number;y:number;pad:number;dpr:number;motion:Motion}){
 const {progress,scale}=motion;
 const top=useDerivedValue(()=>y+pad-(69-30*scale*progress.value));
 return <Image image={layer.image} x={x+pad} y={top} width={layer.image.width()/dpr} height={layer.image.height()/dpr} fit="fill"/>;
}
/** Native Canvas owns all GPU work. No shared offscreen GPU context runs on JS. */
export function ProductGpuCanvas({node,width,height,sourceHeight,viewBoxY,revision,motion}:{motion?:Motion;revision:object;node:FigmaTreeNode;width:number;height:number;sourceHeight:number;viewBoxY:number}){
 const ref=useRef<View>(null),[layoutWidth,setWidth]=useState(width),[origins,setOrigins]=useState<ReadonlyMap<View,{x:number;y:number}>>(new Map());
 const [templateBudget]=useState(()=>createRetainedResourceBudget(128,4*1024*1024,64*1024));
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
 const progress=motion?.progress, scale=motion?.scale??1;
 const viewportMotion=useAnimatedStyle(()=>({height:(240+105*(progress?.value??0))*scale,marginTop:69-30*scale*(progress?.value??0)}));
 const templates=useMemo(()=>createProductGpuResources().templates,[revision,appState]);
 const clearLookups=useCallback(()=>{templateBudget.clear();effects.current.clear();
  if(process.env.EXPO_PUBLIC_MOBILE_PERFORMANCE_TRACE==='1')console.info('MOBILE_FOLDER_RESOURCE_RETIRE '+JSON.stringify(templateBudget.snapshot()));
 },[templateBudget]);
 useEffect(()=>clearLookups,[clearLookups]);
 useEffect(()=>{if(appState!=='active')clearLookups();},[appState,clearLookups]);
 const content=useMemo(()=>{
  if(appState!=='active')return null;
  const resources=createProductGpuResources();resources.effects=effects.current;resources.templates=templates;resources.templateBudget=templateBudget;
  const bind:ProductPoseBinder|undefined=motion?{
   endWorld:[world[0],0,0,world[3],pad,pad+30*world[3]],endTransforms:motion.endTransforms,fadeIds:motion.fadeIds,
   path:({key,...props})=><MotionPath key={key} {...props} progress={motion.progress}/>,
   glass:({key,...props})=><MotionGlass key={key} {...props} progress={motion.progress}/>,
   opacity:(key,children)=><MotionOpacity key={key} progress={motion.progress}>{children}</MotionOpacity>,
  }:undefined;
  return productGpuScene(Skia,node,resources,[world[0],0,0,world[3],pad,world[5]+pad],bind);
 },[appState,node,layoutWidth,height,sourceHeight,viewBoxY,pad,templates,motion,templateBudget]);
 useEffect(()=>{if(process.env.EXPO_PUBLIC_MOBILE_PERFORMANCE_TRACE==='1')console.info('MOBILE_FOLDER_RESOURCES '+JSON.stringify({
  templates:templateBudget.snapshot(),shaderLookupEntries:effects.current.size,
  captureLoans:appState==='active'?leased.length:0,
 }));},[appState,content,leased,templateBudget]);
 const canvas=<Canvas style={{position:'absolute',left:-pad,top:-pad,width:layoutWidth+pad*2,height:(motion?450*scale:height)+pad*2}}>
  {(appState==='active'?leased:[]).filter(layer=>layers.includes(layer)&&origins.has(layer.root)).map((layer,index)=>{
   const {x,y}=origins.get(layer.root)!;
   return motion?<MotionCapture key={index} layer={layer} x={x} y={y} pad={pad} dpr={dpr} motion={motion}/>:<Image key={index} image={layer.image} x={x+pad} y={y+pad} width={layer.image.width()/dpr} height={layer.image.height()/dpr} fit="fill"/>;
  })}
  {content}
 </Canvas>;
 return <View ref={ref} collapsable={false} pointerEvents="none" accessibilityElementsHidden style={{width:'100%',...(motion?{}:{height,overflow:'hidden'})}} onLayout={event=>setWidth(event.nativeEvent.layout.width)}>
  {motion?<Animated.View style={[{overflow:'hidden'},viewportMotion]}>{canvas}</Animated.View>:canvas}
 </View>;
}
