import {SourceGlassLayer} from './glass/SourceGlassLayer';
import Svg,{ClipPath,Defs,G,Path,Rect} from 'react-native-svg';
import {Platform} from 'react-native';
import {FigmaEffects,hasRenderableSourceEffects,type FigmaSourceEffect} from './FigmaEffects';
import {FigmaGeometry} from './FigmaGeometry';

type Matrix={m00:number;m01:number;m02:number;m10:number;m11:number;m12:number};
export type FigmaTreeNode={
 sourceNodeId:string;size:{x:number;y:number};transform:Matrix;opacity:number;visible:boolean;clipsContent:boolean;mask:boolean;booleanOperation:boolean;
 blendMode?:string;cornerRadius?:number;
 maskPaths:readonly {path:string;fillRule:'evenodd'|'nonzero'}[];
 effects:readonly FigmaSourceEffect[];
 geometry:Parameters<typeof FigmaGeometry>[0]['geometry'];children:readonly FigmaTreeNode[];
};
const matrix=(t:Matrix)=>`matrix(${t.m00} ${t.m10} ${t.m01} ${t.m11} ${t.m02} ${t.m12})`;
const blendStyle=(blendMode:string|undefined)=>Platform.OS==='web'&&blendMode&&blendMode!=='NORMAL'?{mixBlendMode:blendMode.toLowerCase().replace('_','-')}:Platform.OS==='web'?{mixBlendMode:'normal'}:undefined;
function Node({node,prefix,root=false}:{node:FigmaTreeNode;prefix:string;root?:boolean}){
 if(!node.visible)return null;
 const id=`${prefix}-${node.sourceNodeId.replace(':','-')}`,effects=hasRenderableSourceEffects(node.effects)?node.effects:[];
 let mask:string|undefined;
 const children=(node.booleanOperation?[]:node.children).map(child=>{
  if(child.mask){mask=`${prefix}-mask-${child.sourceNodeId.replace(':','-')}`;return null;}
  return <G key={child.sourceNodeId} clipPath={mask?`url(#${mask})`:undefined}><Node node={child} prefix={prefix}/></G>;
 });
 return <G transform={root?undefined:matrix(node.transform)} opacity={node.opacity} style={blendStyle(node.blendMode)} {...(Platform.OS==='web'?{'data-source-group':node.sourceNodeId,'data-source-properties':JSON.stringify({size:node.size,transform:node.transform,opacity:node.opacity,visible:node.visible,clipsContent:node.clipsContent,blendMode:node.blendMode??'NORMAL',cornerRadius:node.cornerRadius??0,isMask:node.mask,booleanOperation:node.booleanOperation,effects:node.effects,children:node.children.map(child=>child.sourceNodeId)})}:{})}>
  <Defs>
   {node.clipsContent&&<ClipPath id={`${id}-frame`}><Rect width={node.size.x} height={node.size.y} rx={node.cornerRadius??0} ry={node.cornerRadius??0}/></ClipPath>}
   {node.children.filter(c=>c.mask).map(c=><ClipPath key={c.sourceNodeId} id={`${prefix}-mask-${c.sourceNodeId.replace(':','-')}`}>{c.maskPaths.map((p,i)=><Path key={i} d={p.path} fill="white" transform={matrix(c.transform)} fillRule={p.fillRule}/>)}</ClipPath>)}
   {effects.length>0&&<FigmaEffects effects={effects} id={`${id}-effects`}/>}
  </Defs>
  <G clipPath={node.clipsContent?`url(#${id}-frame)`:undefined}>
   <SourceGlassLayer effects={node.effects.filter(e=>e.type==='GLASS')} width={node.size.x} height={node.size.y} paths={node.geometry.length?node.geometry.map(p=>({path:p.path,fillRule:p.fillRule})):[{path:`M0 0 H${node.size.x} V${node.size.y} H0 Z`}]} sourceNodeId={node.sourceNodeId}/>
   <G filter={effects.length>0?`url(#${id}-effects)`:undefined}>{node.geometry.length>0&&<Svg width={node.size.x} height={node.size.y} style={{overflow:'visible'}}><FigmaGeometry geometry={node.geometry.map(layer=>({...layer,sourceSize:layer.sourceSize??node.size}))} width={node.size.x} height={node.size.y} prefix={id} overflow="visible"/></Svg>}
   <SourceGlassLayer effects={node.effects.filter(e=>e.type==='NOISE')} width={node.size.x} height={node.size.y} paths={node.geometry.map(p=>({path:p.path,fillRule:p.fillRule}))} sourceNodeId={node.sourceNodeId}/>
   {children}</G>
  </G>
 </G>;
}
export function FigmaTree({node,prefix,testID,width=node.size.x}:{node:FigmaTreeNode;prefix:string;testID?:string;width?:number}){
 return <Svg testID={testID} pointerEvents="none" width={width} height={node.size.y * width / node.size.x} viewBox={`0 0 ${node.size.x} ${node.size.y}`}><Node node={node} prefix={prefix} root/></Svg>;
}
