import {useEffect,useMemo} from 'react';
import {Skia,useFont} from '@shopify/react-native-skia';
import {mobileFontAssets} from '../../theme/fonts';
import {sceneMatrix} from '../../components/mobile/NativeFigmaScene.native';
import {ProductGpuCanvas} from '../../components/mobile/glass/ProductGpuCanvas.native';
import type {FigmaTreeNode} from '../../components/mobile/FigmaTree';
import type {ProductFolderSceneProps} from './ProductFolderScene';
import {getSourceMotion} from '../../design/sourceMotionEvidence';
import {motionRecipe} from '../../design/runtime/motionRecipes';
import {usePlatformMotion} from '../../components/mobile/usePlatformMotion.native';
import {useLiveGlassBackdrop} from '../../components/mobile/glass/LiveGlassBackdrop.native';
import type {Matrix} from '../../components/mobile/glass/productGpuScene';
import {productFolderEvidence as source} from './productFolderEvidence';
const node=(id:string,size:{x:number;y:number},geometry:FigmaTreeNode['geometry'],transform:Matrix=sceneMatrix(),effects:FigmaTreeNode['effects']=[],children:FigmaTreeNode[]=[]):FigmaTreeNode=>({sourceNodeId:id,size,geometry,transform:{m00:transform[0],m10:transform[1],m01:transform[2],m11:transform[3],m02:transform[4],m12:transform[5]},effects,children,opacity:1,visible:true,clipsContent:false,mask:false,booleanOperation:false,maskPaths:[]});
const origin=source.closedBackTransform;
const matrix=(t:{[K in keyof typeof origin]:number}):Matrix=>[t.m00,t.m10,t.m01,t.m11,t.m02-origin.m02,t.m12-origin.m12];
const folderRecipe=motionRecipe(getSourceMotion('280:26962','ON_CLICK','380:147')!);
const endTransforms=Object.fromEntries([
 [source.closed.surfaceNodeId,matrix(source.openBackTransform)],
 [source.closedFront.surfaceNodeId,matrix(source.openFrontTransform)],
 ...source.previewSlots.map(slot=>[slot.sourceNodeId,matrix(slot.transform)] as const),
]);
const fadeIds=new Set(source.previewSlots.slice(1).map(slot=>slot.sourceNodeId));
export function ProductFolderScene({expanded,width,items}:ProductFolderSceneProps){
 const {progress,to}=usePlatformMotion(folderRecipe);
 const {appState}=useLiveGlassBackdrop();
 useEffect(()=>{if(appState==='active'||appState==='unknown')to(expanded?1:0);},[expanded,appState]);
 const scale=width/260;
 const motion=useMemo(()=>({progress,scale,endTransforms,fadeIds}),[progress,scale]);
 const font=useFont(mobileFontAssets.AlibabaPuHuiTiRegular,28);
 const contentKey=JSON.stringify(items.slice(0,source.previewSlots.length).map(item=>Array.from(item.name.trim())[0]??'·'));
 const geometryBySlot=useMemo(()=>(JSON.parse(contentKey) as string[]).map((text,index)=>{
   const slot=source.previewSlots[index];
   const r=slot.cornerRadius,w=slot.size.x,h=slot.size.y;
   const geometry:FigmaTreeNode['geometry'][number][]=[{sourceNodeId:slot.sourceNodeId,path:`M${r} 0 H${w-r} A${r} ${r} 0 0 1 ${w} ${r} V${h-r} A${r} ${r} 0 0 1 ${w-r} ${h} H${r} A${r} ${r} 0 0 1 0 ${h-r} V${r} A${r} ${r} 0 0 1 ${r} 0Z`,fill:'#FFFFFF',opacity:.7,sourceEffects:[]}];
   if(font){const metrics=font.getMetrics(),x=(w-font.measureText(text).width)/2,y=h/2-(metrics.ascent+metrics.descent)/2;const path=Skia.Path.MakeFromText(text,x,y,font);if(path){geometry.push({sourceNodeId:slot.sourceNodeId,path:path.toSVGString(),fill:'#494A64',opacity:1,sourceEffects:[]});path.dispose();}}
   return geometry;
 }),[contentKey,font]);
 const tree=useMemo(()=>{
  const shape=(kind:'closed'|'closedFront',transform:Matrix)=>node(source[kind].surfaceNodeId,{x:source[kind].size.width,y:source[kind].size.height},source[kind].geometry.map(g=>({...g,sourceEffects:[],paint:source[kind].surfaceFills[0]})),transform,source[kind].surfaceEffects);
  const preview=geometryBySlot.map((geometry,index)=>{
   const slot=source.previewSlots[index];
   return node(slot.sourceNodeId,slot.size,geometry,matrix(source.closedPreviewSlots[index].transform));
  });
  const face=shape('closedFront',matrix(source.closedFrontTransform));face.children=[node('folder-source-slogan',{x:260,y:185},source.slogan.glyphs.map(g=>({sourceNodeId:'280:26962',path:g.path,fill:g.fill,opacity:g.opacity,sourceEffects:[],transform:`matrix(${g.fontSize} 0 0 ${-g.fontSize} ${17+g.position.x} ${113+g.position.y})`})))];
  return node('folder-ordered-root',{x:260,y:240},[],sceneMatrix(),[],[shape('closed',matrix(source.closedBackTransform)),...preview,face]);
 },[geometryBySlot]);
 return <ProductGpuCanvas revision={geometryBySlot} node={tree} width={260} height={240*scale} sourceHeight={240} viewBoxY={0} motion={motion}/>;
}
