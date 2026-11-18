/** @vitest-environment happy-dom */
import {act,createElement,forwardRef,useImperativeHandle} from 'react';
import {createRoot} from 'react-dom/client';
import {expect,test,vi} from 'vitest';
vi.mock('react-native',async()=>{
 const web=await vi.importActual<any>('react-native-web');
 return {...web,Platform:{OS:'ios'},View:forwardRef(({children,pointerEvents,testID}:any,ref:any)=>{
  useImperativeHandle(ref,()=>({measureInWindow:(done:any)=>done(0,0,402,874)}));
  return createElement('div',{'data-testid':testID,'data-pointer-events':pointerEvents},children);
 }),AppState:{currentState:'active',addEventListener:()=>({remove(){}})},AccessibilityInfo:{isReduceMotionEnabled:()=>Promise.resolve(false),addEventListener:()=>({remove(){}})}};
});
vi.mock('../components/mobile/sourceRouteSnapshot',()=>({captureRoutePresentation:()=>Promise.resolve(null),measureRouteNode:()=>Promise.resolve({x:0,y:0,width:402,height:874}),RouteSnapshotView:()=>null}));
import {SourceRouteTransition,SourceRouteAction} from '../components/mobile/SourceRouteTransition';
import {getSourceMotion} from '../design/sourceMotionEvidence';
test.each(['/privacy','/settings','/password-recovery'])('auxiliary %s remains touchable when its optional snapshot fails',async path=>{
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const host=document.createElement('div');document.body.append(host);const root=createRoot(host);
 try {
  await act(async()=>root.render(createElement(SourceRouteTransition,{currentPath:path},createElement('button',null,'返回'))));
  expect(host.querySelector('[data-testid="source-route-presentation"]')?.getAttribute('data-pointer-events')).toBe('auto');
 }finally{act(()=>root.unmount());host.remove();}
});
test('only source transitions wait for snapshots while ordinary native controls stay touchable',async()=>{
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;const host=document.createElement('div');document.body.append(host);const root=createRoot(host);
 try{await act(async()=>root.render(createElement(SourceRouteTransition,{currentPath:'/'},
  createElement(SourceRouteAction,{motion:getSourceMotion('825:5828','ON_CLICK')!,onPress:()=>{},children:(_press:()=>void,ready:boolean)=>createElement('button',{disabled:!ready},'源转场')}))));
 expect(host.querySelector('[data-testid="source-route-presentation"]')?.getAttribute('data-pointer-events')).toBe('auto');
 expect(host.querySelector('button')?.disabled).toBe(true);
 }finally{act(()=>root.unmount());host.remove();}
});
