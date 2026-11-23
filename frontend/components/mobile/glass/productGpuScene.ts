import {createElement,type ReactElement} from 'react';
import type {Skia,SkPath,SkRuntimeEffect,SkPaint} from '@shopify/react-native-skia';
import type {FigmaTreeNode} from '../FigmaTree';
import {nativeGlassShader} from './nativeGlassShader';
import {sourcePathSegments} from './sourcePathSegments';

type Matrix=readonly [number,number,number,number,number,number];
const identity:Matrix=[1,0,0,1,0,0];
const multiply=(l:Matrix,r:Matrix):Matrix=>[l[0]*r[0]+l[2]*r[1],l[1]*r[0]+l[3]*r[1],l[0]*r[2]+l[2]*r[3],l[1]*r[2]+l[3]*r[3],l[0]*r[4]+l[2]*r[5]+l[4],l[1]*r[4]+l[3]*r[5]+l[5]];
const invert=(m:Matrix):Matrix=>{const d=m[0]*m[3]-m[1]*m[2];return [m[3]/d,-m[1]/d,-m[2]/d,m[0]/d,(m[2]*m[5]-m[3]*m[4])/d,(m[1]*m[4]-m[0]*m[5])/d];};
const parse=(text?:string):Matrix=>(text?.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi)?.map(Number)??identity) as unknown as Matrix;
const values=(m:Matrix)=>[m[0],m[2],m[4],m[1],m[3],m[5],0,0,1];
const columns=(m:Matrix)=>[m[0],m[1],0,m[2],m[3],0,m[4],m[5],1];
const visible=(e:{visible?:boolean})=>e.visible!==false;
export type ProductGpuResources={paths:SkPath[];templates:Map<string,SkPath>;effects:Map<string,SkRuntimeEffect>;paints:SkPaint[]};
export function createProductGpuResources():ProductGpuResources{return {paths:[],templates:new Map(),effects:new Map(),paints:[]};}

/** Same source paths, shader and ordered prefix as the raster oracle; draw on Canvas' render thread. */
export function productGpuScene(api:typeof Skia,node:FigmaTreeNode,resources:ProductGpuResources,world:Matrix=identity):ReactElement {
 const template=(data:string)=>{
  let p=resources.templates.get(data);
  if(!p){p=api.Path.MakeFromSVGString(data)??undefined;if(!p)throw Error('Invalid source folder path');resources.templates.set(data,p);}
  return p;
 };
 const path=(data:string,m:Matrix)=>{const p=template(data).copy();p.transform(api.Matrix(values(m)));resources.paths.push(p);return p;};
 const render=(n:FigmaTreeNode,parent:Matrix,root=false):ReactElement|null=>{
  if(!n.visible)return null;
  if(n.mask||n.booleanOperation||n.clipsContent||n.effects.some(e=>visible(e)&&e.type!=='GLASS'))throw Error('Product GPU path requires the audited direct folder tree');
  const t=n.transform,m=root?parent:multiply(parent,[t.m00,t.m10,t.m01,t.m11,t.m02,t.m12]);
  const children:ReactElement[]=[];
  for(const e of n.effects.filter(e=>visible(e)&&e.type==='GLASS')){
   const local=api.Path.Make();resources.paths.push(local);
   for(const g of n.geometry)local.addPath(template(g.path));
   const key=JSON.stringify([e,n.geometry.map(g=>g.path)]);
   let effect=resources.effects.get(key);
   if(!effect){effect=api.RuntimeEffect.Make(nativeGlassShader(e,sourcePathSegments(local.toCmds())))??undefined;if(!effect)throw Error('Source folder glass shader failed');resources.effects.set(key,effect);}
   const clip=local.copy();clip.transform(api.Matrix(values(m)));resources.paths.push(clip);
   const blur=(e.radius??0)/2*Math.hypot(m[0],m[1]);
   const filter=createElement('skRuntimeShaderImageFilter',{source:effect,uniforms:{world:columns(m),inverseWorld:columns(invert(m))}},blur>0?createElement('skBlurImageFilter',{blur,mode:'clamp'}):null);
   children.push(createElement('skGroup',{key:'glass-'+children.length,clip},createElement('skBackdropFilter',{},filter)));
  }
  for(const [index,g] of n.geometry.entries()){
   const gm=multiply(m,parse(g.transform)),p=path(g.path,gm);if(g.fillRule==='evenodd')p.setFillType(1);
   const paint=g.paint,stops=paint?.gradientStops??[];let shader:ReactElement|null=null;
   if(paint?.type.startsWith('GRADIENT')&&stops.length){
    if(paint.type!=='GRADIENT_LINEAR')throw Error('Folder source requires its original linear paint');
    const size=g.sourceSize??n.size,gradient=multiply(gm,multiply([size.x,0,0,size.y,0,0],invert(parse(paint.transform))));
    shader=createElement('skLinearGradient',{start:api.Point(0,0),end:api.Point(1,0),colors:stops.map(s=>{const c=api.Color(s.color??'#ffffff');c[3]=s.opacity;return c;}),positions:stops.map(s=>s.position),mode:'clamp',matrix:api.Matrix(values(gradient))});
   }
   children.push(createElement('skPath',{key:'path-'+index,path:p,start:0,end:1,color:g.fill??'transparent',opacity:g.opacity,antiAlias:true},shader));
  }
  for(const child of n.children){const content=render(child,m);if(content)children.push(content);}
  if(!root&&n.opacity!==1){const paint=api.Paint();paint.setAlphaf(n.opacity);resources.paints.push(paint);return createElement('skGroup',{key:n.sourceNodeId,layer:paint},children);}
  return createElement('skGroup',{key:n.sourceNodeId},children);
 };
 return render(node,world,true)??createElement('skGroup');
}
