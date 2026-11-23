import {createElement,type ReactElement} from 'react';
import type {Skia,SkPath,SkRuntimeEffect,SkPaint} from '@shopify/react-native-skia';
import type {FigmaTreeNode} from '../FigmaTree';
import {nativeGlassShader} from './nativeGlassShader';
import type {createRetainedResourceBudget} from './nativeFrameResources';
import {sourcePathSegments} from './sourcePathSegments';

export type Matrix=readonly [number,number,number,number,number,number];
const identity:Matrix=[1,0,0,1,0,0];
const multiply=(l:Matrix,r:Matrix):Matrix=>[l[0]*r[0]+l[2]*r[1],l[1]*r[0]+l[3]*r[1],l[0]*r[2]+l[2]*r[3],l[1]*r[2]+l[3]*r[3],l[0]*r[4]+l[2]*r[5]+l[4],l[1]*r[4]+l[3]*r[5]+l[5]];
const invert=(m:Matrix):Matrix=>{'worklet';const d=m[0]*m[3]-m[1]*m[2];return [m[3]/d,-m[1]/d,-m[2]/d,m[0]/d,(m[2]*m[5]-m[3]*m[4])/d,(m[1]*m[4]-m[0]*m[5])/d];};
const parse=(text?:string):Matrix=>(text?.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi)?.map(Number)??identity) as unknown as Matrix;
export const productMatrixValues=(m:Matrix)=>{'worklet';return [m[0],m[2],m[4],m[1],m[3],m[5],0,0,1];};
const values=productMatrixValues;
const columns=(m:Matrix)=>{'worklet';return [m[0],m[1],0,m[2],m[3],0,m[4],m[5],1];};
export const productUniforms=(m:Matrix)=>{'worklet';return {world:columns(m),inverseWorld:columns(invert(m))};};
export const interpolateProductMatrix=(a:Matrix,b:Matrix,p:number):Matrix=>{'worklet';return [a[0]+(b[0]-a[0])*p,a[1]+(b[1]-a[1])*p,a[2]+(b[2]-a[2])*p,a[3]+(b[3]-a[3])*p,a[4]+(b[4]-a[4])*p,a[5]+(b[5]-a[5])*p];};
type Pose={from:Matrix;to:Matrix};
export type ProductPoseBinder={endWorld:Matrix;endTransforms:Readonly<Record<string,Matrix>>;fadeIds:ReadonlySet<string>;
 path:(props:Pose&{key:string;path:SkPath;color:string;opacity:number;shader:ReactElement|null})=>ReactElement;
 glass:(props:Pose&{key:string;clip:SkPath;source:SkRuntimeEffect;radius:number})=>ReactElement;
 opacity:(key:string,children:ReactElement[])=>ReactElement;
};
const visible=(e:{visible?:boolean})=>e.visible!==false;
export type ProductGpuResources={paths:SkPath[];templates:Map<string,SkPath>;effects:Map<string,SkRuntimeEffect>;paints:SkPaint[];templateBudget?:ReturnType<typeof createRetainedResourceBudget>};
export function createProductGpuResources():ProductGpuResources{return {paths:[],templates:new Map(),effects:new Map(),paints:[]};}

/** Same source paths, shader and ordered prefix as the raster oracle; draw on Canvas' render thread. */
export function productGpuScene(api:typeof Skia,node:FigmaTreeNode,resources:ProductGpuResources,world:Matrix=identity,bind?:ProductPoseBinder):ReactElement {
 const template=(data:string,evenOdd=false)=>{
  const key=evenOdd?'evenodd:'+data:data;
  let p=resources.templates.get(key);
  if(!p){
   const parseTemplate=()=>{const path=api.Path.MakeFromSVGString(data);if(!path)throw Error('Invalid source folder path');if(evenOdd)path.setFillType(1);return path;};
   const loan=resources.templateBudget?.acquire(key,'path',null,parseTemplate);
   if(loan){try{p=loan.value.copy();}finally{loan.release();}}
   else p=parseTemplate();
   // Only the scene copy can reach the Canvas. Cache eviction cannot destroy it.
   resources.templates.set(key,p);
  }
  return p;
 };
 const path=(data:string,m:Matrix)=>{const p=template(data).copy();p.transform(api.Matrix(values(m)));resources.paths.push(p);return p;};
 const render=(n:FigmaTreeNode,parent:Matrix,root=false,endParent=parent):ReactElement|null=>{
  if(!n.visible)return null;
  if(n.mask||n.booleanOperation||n.clipsContent||n.effects.some(e=>visible(e)&&e.type!=='GLASS'))throw Error('Product GPU path requires the audited direct folder tree');
  const t=n.transform,localTransform:Matrix=root?identity:[t.m00,t.m10,t.m01,t.m11,t.m02,t.m12];
  const m=multiply(parent,localTransform), end=multiply(endParent,bind?.endTransforms[n.sourceNodeId]??localTransform);
  const children:ReactElement[]=[];
  for(const e of n.effects.filter(e=>visible(e)&&e.type==='GLASS')){
   const local=api.Path.Make();resources.paths.push(local);
   for(const g of n.geometry)local.addPath(template(g.path));
   const key=JSON.stringify([e,n.geometry.map(g=>g.path)]);
   let effect=resources.effects.get(key);
   if(!effect){
    effect=api.RuntimeEffect.Make(nativeGlassShader(e,sourcePathSegments(local.toCmds())))??undefined;
    if(!effect)throw Error('Source folder glass shader failed');
    resources.effects.set(key,effect);
    // The render tree can still own an effect after our lookup reference is
    // dropped. Never dispose these shared JSI objects from the JS cache.
    let lookupBytes=0;
    for(const lookupKey of resources.effects.keys())lookupBytes+=lookupKey.length*2;
    for(const oldest of resources.effects.keys()){
     if(resources.effects.size<=32&&lookupBytes<=256*1024)break;
     lookupBytes-=oldest.length*2;resources.effects.delete(oldest);
    }
   }
   if(bind){children.push(bind.glass({key:'glass-'+children.length,clip:local,source:effect,radius:(e.radius??0)/2,from:m,to:end}));continue;}
   const clip=local.copy();clip.transform(api.Matrix(values(m)));resources.paths.push(clip);
   const blur=(e.radius??0)/2*Math.hypot(m[0],m[1]);
   const filter=createElement('skRuntimeShaderImageFilter',{source:effect,uniforms:productUniforms(m)},blur>0?createElement('skBlurImageFilter',{blur,mode:'clamp'}):null);
   children.push(createElement('skGroup',{key:'glass-'+children.length,clip},createElement('skBackdropFilter',{},filter)));
  }
  for(const [index,g] of n.geometry.entries()){
   const local=parse(g.transform), gm=multiply(m,local), p=bind?template(g.path,g.fillRule==='evenodd'):path(g.path,gm);if(!bind&&g.fillRule==='evenodd')p.setFillType(1);
   const paint=g.paint,stops=paint?.gradientStops??[];let shader:ReactElement|null=null;
   if(paint?.type.startsWith('GRADIENT')&&stops.length){
    if(paint.type!=='GRADIENT_LINEAR')throw Error('Folder source requires its original linear paint');
    const size=g.sourceSize??n.size,gradient=multiply(bind?identity:gm,multiply([size.x,0,0,size.y,0,0],invert(parse(paint.transform))));
    shader=createElement('skLinearGradient',{start:api.Point(0,0),end:api.Point(1,0),colors:stops.map(s=>{const c=api.Color(s.color??'#ffffff');c[3]=s.opacity;return c;}),positions:stops.map(s=>s.position),mode:'clamp',matrix:api.Matrix(values(gradient))});
   }
   if(bind){children.push(bind.path({key:'path-'+index,path:p,from:gm,to:multiply(end,local),color:g.fill??'transparent',opacity:g.opacity,shader}));continue;}
   children.push(createElement('skPath',{key:'path-'+index,path:p,start:0,end:1,color:g.fill??'transparent',opacity:g.opacity,antiAlias:true},shader));
  }
  for(const child of n.children){const content=render(child,m,false,end);if(content)children.push(content);}
  if(bind?.fadeIds?.has(n.sourceNodeId))return bind.opacity(n.sourceNodeId,children);
  if(!root&&n.opacity!==1){const paint=api.Paint();paint.setAlphaf(n.opacity);resources.paints.push(paint);return createElement('skGroup',{key:n.sourceNodeId,layer:paint},children);}
  return createElement('skGroup',{key:n.sourceNodeId},children);
 };
 return render(node,world,true,bind?.endWorld??world)??createElement('skGroup');
}
