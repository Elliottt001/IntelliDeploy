import {expect,test,vi} from 'vitest';
import {createRetainedResourceBudget,nativeFrameResources} from '../components/mobile/glass/nativeFrameResources';
import {createProductGpuResources,productGpuScene} from '../components/mobile/glass/productGpuScene';
import {makeMutable} from 'react-native-reanimated';
import type {SkImage,SkSurface} from '@shopify/react-native-skia';

const state=vi.hoisted(()=>({queue:[] as (()=>void)[], compose:vi.fn()}));
vi.mock('react-native-reanimated',()=>({
 runOnUI:(fn:(...args:any[])=>void)=>(...args:any[])=>state.queue.push(()=>fn(...args)),
 runOnJS:(fn:unknown)=>fn,makeMutable:(value:unknown)=>({value}),
}));
vi.mock('@shopify/react-native-skia',()=>({Skia:{}}));
vi.mock('../components/mobile/glass/compiledNativeScene',()=>({composeCompiledNativeScene:state.compose}));
import {createNativeSceneController} from '../components/mobile/glass/nativeSceneController.native';

const handle=()=>({dispose:vi.fn()});
const flush=()=>{while(state.queue.length)state.queue.shift()!();};

test('published metrics count live output, and a superseded generation releases its handles once',()=>{
 const image=makeMutable<SkImage|null>(null),surface=makeMutable<SkSurface|null>(null),requestedGeneration=makeMutable(0),publishedGeneration=makeMutable(0);
 const abandon={image:handle(),surface:handle()};
 const valid={image:{...handle(),makeNonTextureImage:handle},surface:handle()};
 const publish=vi.fn();
 const controller=createNativeSceneController({image,surface,requestedGeneration,publishedGeneration,program:{} as any,onPublish:publish});
 state.compose.mockReset().mockImplementationOnce(()=>{controller.update([],2);return abandon;}).mockReturnValueOnce(valid);
 controller.update([],1);flush();
 expect(abandon.image.dispose).toHaveBeenCalledTimes(1);
 expect(abandon.surface.dispose).toHaveBeenCalledTimes(1);
 expect(publishedGeneration.value).toBe(2);
 expect(publish.mock.calls[0][1].resources).toMatchObject({created:4,released:2,live:2,knownBytes:0,unknown:2});
 controller.dispose();controller.dispose();flush();
 expect(valid.image.dispose).toHaveBeenCalledTimes(1);
 expect(valid.surface.dispose).toHaveBeenCalledTimes(1);
});

test('frame factories count unique live handles and repeated release never disposes twice',()=>{
 const same=handle();const frame=nativeFrameResources({Make:()=>same});
 frame.api.Make();frame.api.Make();frame.release(same);frame.release(same);
 expect(same.dispose).toHaveBeenCalledTimes(1);
 expect(frame.finish()).toMatchObject({created:1,released:1,live:0});
});

test('a cache at its byte limit never destroys a borrowed image; unknown GPU bytes stay explicit',()=>{
 const a=handle(),b=handle();
 const budget=createRetainedResourceBudget(2,100,40);
 const loan=budget.acquire('image','image',80,()=>a);
 const newer=budget.acquire('shader','shader',null,()=>b);
 expect(a.dispose).not.toHaveBeenCalled();
 expect(budget.snapshot()).toMatchObject({created:2,live:2,knownBytes:80,unknown:1,borrowed:2,chargedBytes:120});
 budget.clear();
 expect(b.dispose).not.toHaveBeenCalled();
 loan.release();loan.release();newer.release();
 expect(a.dispose).toHaveBeenCalledTimes(1);expect(b.dispose).toHaveBeenCalledTimes(1);
 expect(budget.snapshot()).toMatchObject({created:2,released:2,live:0,unknown:0,borrowed:0});
});


test('idle entries obey both limits and actual byte accounting is separate from the unknown charge',()=>{
 const budget=createRetainedResourceBudget(2,100,40);
 const a=handle(),b=handle(),c=handle(),d=handle();
 budget.acquire('a','image',70,()=>a).release();
 budget.acquire('b','path',null,()=>b).release();
 expect(a.dispose).toHaveBeenCalledTimes(1);
 budget.acquire('c','surface',20,()=>c).release();
 budget.acquire('d','picture',10,()=>d).release();
 expect(b.dispose).toHaveBeenCalledTimes(1);
 expect(budget.snapshot()).toMatchObject({cacheEntries:2,knownBytes:30,unknown:0,chargedBytes:30,byKind:{surface:1,picture:1}});
 budget.clear();
 expect(c.dispose).toHaveBeenCalledTimes(1);expect(d.dispose).toHaveBeenCalledTimes(1);
});

test('folder template retirement cannot dispose the detached path copy referenced by a pose',()=>{
 const drawPath=handle(),cachedPath={...handle(),copy:()=>drawPath};
 const make=vi.fn(()=>cachedPath);
 const api={Path:{MakeFromSVGString:make}} as unknown as Parameters<typeof productGpuScene>[0];
 const scene={sourceNodeId:'r',visible:true,opacity:1,geometry:[{path:'M0 0 L1 1',opacity:1}],effects:[],children:[]} as unknown as Parameters<typeof productGpuScene>[1];
 const binder={endWorld:[1,0,0,1,0,0],endTransforms:{},fadeIds:new Set(),path:vi.fn(()=>null),glass:vi.fn(),opacity:vi.fn()} as unknown as NonNullable<Parameters<typeof productGpuScene>[4]>;
 const cache=createRetainedResourceBudget(2,1024,50);
 for(let i=0;i<2;i++)productGpuScene(api,scene,{...createProductGpuResources(),templateBudget:cache},undefined,binder);
 expect(make).toHaveBeenCalledTimes(1);
 expect(binder.path).toHaveBeenLastCalledWith(expect.objectContaining({path:drawPath}));
 cache.clear();
 expect(cachedPath.dispose).toHaveBeenCalledTimes(1);
 expect(drawPath.dispose).not.toHaveBeenCalled();
});
