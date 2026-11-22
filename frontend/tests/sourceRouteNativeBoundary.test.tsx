import {expect,test,vi} from 'vitest';
import {createElement} from 'react';
const capture=vi.hoisted(()=>({make:vi.fn()}));
vi.mock('@shopify/react-native-skia',()=>({makeImageFromView:capture.make,Canvas:()=>null,Image:()=>null}));
import {captureRoutePresentation,RouteSnapshotView} from '../components/mobile/sourceRouteSnapshot.native';
import {compileScenarioInput,loadScenarioRegistry} from '../scripts/mobile-remediation-evidence.mjs';
test('native route snapshot uses the actual view ref and explicit image ownership without offscreen GPU resources',async()=>{
 const image={dispose:vi.fn()},ref={current:{measureInWindow:(done:Function)=>done(0,0,430,932)} as any};capture.make.mockResolvedValueOnce(image);
 const snapshot=await captureRoutePresentation(ref);expect(capture.make).toHaveBeenLastCalledWith(ref);
 expect(snapshot?.image).toBe(image);const view=RouteSnapshotView({snapshot:snapshot!,x:-25,y:0,width:430,height:932});
 expect(view.props.pointerEvents).toBe('none');expect(view.props.accessibilityElementsHidden).toBe(true);
 expect(view.props.style).toMatchObject({left:-25,width:430,height:932});
 snapshot!.dispose();expect(image.dispose).toHaveBeenCalledTimes(1);
 expect(await captureRoutePresentation({current:null})).toBeNull();
});
test('unlaid-out native views are never handed to the fatal screenshot API',async()=>{
 capture.make.mockClear();
 const snapshot=await captureRoutePresentation({current:{measureInWindow:(done:Function)=>done(0,0,0,0)} as any});
 expect(snapshot).toBeNull();expect(capture.make).not.toHaveBeenCalled();
});
test('a newly committed Fabric tag retries on a real frame before source navigation becomes ready',async()=>{
 capture.make.mockReset();const image={dispose:vi.fn()},ref={current:{measureInWindow:(done:Function)=>done(0,0,402,874)} as any};
 vi.stubGlobal('requestAnimationFrame',(callback:Function)=>{callback(0);return 1;});
 try{
  capture.make.mockRejectedValueOnce(new Error('Failed to create image from view tag')).mockResolvedValueOnce(image);
  const snapshot=await captureRoutePresentation(ref);
  expect(snapshot?.image).toBe(image);expect(capture.make).toHaveBeenCalledTimes(2);
  snapshot?.dispose();expect(image.dispose).toHaveBeenCalledTimes(1);
 }finally{vi.unstubAllGlobals();}
});
test('a captured image from a replaced view is disposed before publication',async()=>{
 capture.make.mockReset();let complete!:(image:any)=>void;const image={dispose:vi.fn()};
 const ref={current:{measureInWindow:(done:Function)=>done(0,0,402,874)} as any};
 capture.make.mockReturnValueOnce(new Promise(resolve=>{complete=resolve}));
 const pending=captureRoutePresentation(ref);await vi.waitFor(()=>expect(capture.make).toHaveBeenCalledTimes(1));
 ref.current=null;complete(image);
 expect(await pending).toBeNull();expect(image.dispose).toHaveBeenCalledTimes(1);
});
test('atomic taps do not cover all native stack routes, account isolation or system return input',()=>{
 const scenario=loadScenarioRegistry().scenarios.find((row:{name:string})=>row.name==='navigation-stack');
 expect(compileScenarioInput({scenario,appId:'cn.elliotttzhang.intellideploy',platform:'android'})).toMatchObject({status:'NOT_RUN',commands:[],flow:null});
});
