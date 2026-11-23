import {createRequire} from 'node:module';
import {createElement} from 'react';
import {expect,test} from 'vitest';
import {productGpuScene,createProductGpuResources,interpolateProductMatrix,productUniforms} from '../components/mobile/glass/productGpuScene';
import {renderNativeGroupScene} from '../components/mobile/glass/nativeGroupScene';
import type {FigmaTreeNode} from '../components/mobile/FigmaTree';
const require=createRequire(import.meta.url);
test('render-thread folder source geometry keeps the raster oracle pixels for ordered overlapping groups',async()=>{
 const init=require('canvaskit-wasm/bin/full/canvaskit.js');const ck=await init({locateFile:(file:string)=>require.resolve('canvaskit-wasm/bin/full/'+file)});
 const {JsiSkApi}=require('@shopify/react-native-skia/lib/commonjs/skia/web/JsiSkia');const api=JsiSkApi(ck);
 const {SkiaSGRoot}=require('@shopify/react-native-skia/lib/commonjs/sksg/Reconciler');
 const base={size:{x:36,y:24},transform:{m00:1,m10:0,m01:0,m11:1,m02:0,m12:0},visible:true,opacity:1,clipsContent:false,booleanOperation:false,mask:false,maskPaths:[],effects:[],children:[]} as const;
 // Native RuntimeShaderBuilder is not implemented by the Web adapter. Its
 // real filter output is checked by gpu-parity.native.tsx, with raw results retained.
 const node:FigmaTreeNode={...base,sourceNodeId:'folder-test',geometry:[],children:[{...base,sourceNodeId:'99000:1',geometry:[{sourceNodeId:'99000:1',path:'M3 3 H28 V20 H3 Z',fill:'#ffffff',opacity:.4}]},{...base,sourceNodeId:'99000:2',opacity:.6,geometry:[{sourceNodeId:'99000:2',path:'M10 4 H33 V22 H10 Z',fill:'#ff0000',opacity:.3}]}]};
 const input=api.Surface.Make(36,24)!;const paint=api.Paint();
 for(let x=0;x<36;x++){paint.setColor(api.Color(x%2?'#0000ff':'#00ff00'));input.getCanvas().drawRect(api.XYWHRect(x,0,1,24),paint);}input.flush();const background=input.makeImageSnapshot();
 const oracle=renderNativeGroupScene(api,node,{width:36,height:24,dpr:1,backdrops:[{image:background,x:0,y:0,width:36,height:24}]});
 const surface=api.Surface.Make(36,24)!,resources=createProductGpuResources(),root=new SkiaSGRoot(api);
 await root.render(createElement('skGroup',{},createElement('skImage',{image:background,x:0,y:0,width:36,height:24,fit:'fill'}),productGpuScene(api,node,resources)));
 root.drawOnCanvas(surface.getCanvas());surface.flush();const result=surface.makeImageSnapshot();
 const info={width:36,height:24,colorType:4,alphaType:3};const actual=result.readPixels(0,0,info)!,expected=oracle.readPixels(0,0,info)!;
 const errors=Array.from(actual).map((v:any,i)=>Math.abs(v-expected[i]));expect(Math.max(...errors)).toBeLessThanOrEqual(2);
 root.unmount();result.dispose();oracle.dispose();background.dispose();surface.dispose();input.dispose();paint.dispose();resources.paths.forEach(p=>p.dispose());resources.templates.forEach(p=>p.dispose());resources.paints.forEach(p=>p.dispose());resources.effects.forEach(e=>e.dispose());
});

test('presentation changes reuse parsed source geometry while keeping per-pose transforms independent', () => {
 const data='M0 0 H4 V4 Z', transforms: unknown[]=[];
 let parses=0;
 const api={Path:{MakeFromSVGString(){parses++;const transform=(matrix:unknown)=>transforms.push(matrix);return {transform,copy:()=>({transform})};}}, Matrix:(matrix:unknown)=>matrix} as unknown as Parameters<typeof productGpuScene>[0];
 const geometry=[{sourceNodeId:'preview',path:data,fill:'#fff',opacity:1}];
 const node={sourceNodeId:'preview',visible:true,opacity:1,geometry,effects:[],children:[]} as unknown as FigmaTreeNode;
 const resources=createProductGpuResources();
 productGpuScene(api,node,resources,[1,0,0,1,0,0]);
 productGpuScene(api,node,resources,[1,0,0,1,8,2]);
 expect(parses).toBe(1);
 expect(transforms).toEqual([[1,0,0,0,1,0,0,0,1],[1,0,8,0,1,2,0,0,1]]);
});

test('ordered folder commands retain source paths and expose both world poses to the UI binder',()=>{
 const template={copy(){throw Error('UI binder must receive immutable geometry');}};
 const api={Path:{MakeFromSVGString:()=>template}} as unknown as Parameters<typeof productGpuScene>[0];
 const transform={m00:1,m10:0,m01:0,m11:1,m02:2,m12:3};
 const node={sourceNodeId:'root',visible:true,opacity:1,geometry:[],effects:[],children:[{sourceNodeId:'preview',transform,visible:true,opacity:1,effects:[],children:[],geometry:[{path:'M0 0 L1 1',fill:'#fff',opacity:1}]}]} as unknown as FigmaTreeNode;
 const calls:{from:Parameters<typeof interpolateProductMatrix>[0];to:Parameters<typeof interpolateProductMatrix>[1]}[]=[];
 const bind={endWorld:[2,0,0,2,0,30],endTransforms:{preview:[1,0,0,1,5,7]},path(props:any){calls.push(props);return createElement('skPath');},glass(){throw Error('unexpected glass');},opacity(){throw Error('unexpected opacity');}} as unknown as NonNullable<Parameters<typeof productGpuScene>[4]>;
 productGpuScene(api,node,createProductGpuResources(),[2,0,0,2,0,0],bind);
 expect(calls).toMatchObject([{path:template,from:[2,0,0,2,4,6],to:[2,0,0,2,10,44]}]);
 const [{from,to}]=calls;
 expect(interpolateProductMatrix(from,to,0)).toEqual(from);
 expect(interpolateProductMatrix(from,to,1)).toEqual(to);
 expect(interpolateProductMatrix(from,to,0.5)).toEqual([2,0,0,2,7,25]);
 expect(interpolateProductMatrix(from,to,1.25)).toEqual([2,0,0,2,11.5,53.5]);
 expect(productUniforms(interpolateProductMatrix(from,to,0.5)).world).toEqual([2,0,0,0,2,0,7,25,1]);
});
