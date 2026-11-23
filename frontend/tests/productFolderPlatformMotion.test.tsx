// @vitest-environment happy-dom
import {act,Children,createElement,isValidElement} from 'react';
import {createRoot} from 'react-dom/client';
import {expect,test,vi} from 'vitest';
const fixture=vi.hoisted(()=>({appState:'active',layers:[] as any[]}));
vi.mock('../components/mobile/glass/LiveGlassBackdrop.native',()=>({useLiveGlassBackdrop:()=>fixture}));
vi.mock('react-native',()=>({PixelRatio:{get:()=>1},View:({children,ref}:any)=>{
 if(ref)ref.current={measureInWindow:(callback:(x:number,y:number)=>void)=>callback(0,0)};
 return createElement('div',null,children);
}}));
vi.mock('react-native-reanimated',()=>({default:{View:'div'},useAnimatedStyle:(style:()=>object)=>style(),useDerivedValue:(fn:()=>unknown)=>({value:fn()})}));
vi.mock('@shopify/react-native-skia',()=>({Skia:{},Canvas:({children}:any)=>createElement('div',null,Children.toArray(children).filter(child=>!isValidElement(child)||child.type!=='skGroup')),Image:()=>createElement('div',{'data-image':'capture'})}));
import {ProductGpuCanvas} from '../components/mobile/glass/ProductGpuCanvas.native';
import type {FigmaTreeNode} from '../components/mobile/FigmaTree';

test('folder only draws borrowed background pixels and releases on backgrounding',()=>{
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const release=vi.fn(),borrow=vi.fn(()=>({release}));
 const rootNode={sourceNodeId:'folder',visible:false,transform:{m00:1,m10:0,m01:0,m11:1,m02:0,m12:0},children:[],effects:[]} as unknown as FigmaTreeNode;
 const host=document.createElement('div'),root=createRoot(host);
 fixture.appState='active';
 fixture.layers=[{id:'underlay',image:{width:()=>40,height:()=>40},root:{measureInWindow:(callback:(x:number,y:number)=>void)=>callback(0,0)},borrow}];
 const render=()=>act(()=>root.render(<ProductGpuCanvas revision={rootNode} node={rootNode} width={100} height={100} sourceHeight={100} viewBoxY={0}/>));
 try {
  render();expect(borrow).toHaveBeenCalledTimes(1);expect(host.querySelector('[data-image]')).not.toBeNull();
  fixture.appState='background';render();expect(host.querySelector('[data-image]')).toBeNull();expect(release).toHaveBeenCalledTimes(1);
 } finally {act(()=>root.unmount());}
});
