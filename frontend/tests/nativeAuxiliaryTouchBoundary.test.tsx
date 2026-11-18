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
import {SourceRouteTransition} from '../components/mobile/SourceRouteTransition';
test.each(['/privacy','/settings','/password-recovery'])('auxiliary %s remains touchable when its optional snapshot fails',async path=>{
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const host=document.createElement('div');document.body.append(host);const root=createRoot(host);
 try {
  await act(async()=>root.render(createElement(SourceRouteTransition,{currentPath:path},createElement('button',null,'返回'))));
  expect(host.querySelector('[data-testid="source-route-presentation"]')?.getAttribute('data-pointer-events')).toBe('auto');
 }finally{act(()=>root.unmount());host.remove();}
});
test('formal source route continues to wait for its complete snapshot',async()=>{
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;const host=document.createElement('div');document.body.append(host);const root=createRoot(host);
 try{await act(async()=>root.render(createElement(SourceRouteTransition,{currentPath:'/'},createElement('button',null,'源转场'))));
 expect(host.querySelector('[data-testid="source-route-presentation"]')?.getAttribute('data-pointer-events')).toBe('none');
 }finally{act(()=>root.unmount());host.remove();}
});
