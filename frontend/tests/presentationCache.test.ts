// @vitest-environment happy-dom
import { expect, test, vi } from 'vitest';
import {act,createElement} from 'react';
import {createRoot} from 'react-dom/client';
const native=vi.hoisted(()=>({make:vi.fn()}));
vi.mock('@shopify/react-native-skia',()=>({makeImageFromView:native.make,Canvas:()=>null,Image:()=>null}));
vi.mock('react-native',async()=>({...await vi.importActual<any>('react-native-web'),Platform:{OS:'ios'},AppState:{addEventListener:()=>({remove(){}})}}));
import {captureScopedRoutePresentation} from '../components/mobile/sourceRouteSnapshot.native';
import {SourceRouteTransition,SourceRouteAction} from '../components/mobile/SourceRouteTransition';
import {getSourceMotion} from '../design/sourceMotionEvidence';
import {compileScenarioInput,loadScenarioRegistry} from '../scripts/mobile-remediation-evidence.mjs';

import {
  StalePresentationError,
  createPresentationCache,
  navigateFromPresentationCache,
  type PresentationKey,
} from '../components/mobile/presentationCache';

const baseKey: PresentationKey = {
  route: '/', nodeKey: 'root', generation: 1,
  viewportWidth: 402, viewportHeight: 874, dpr: 3,
  layoutRevision: 2, contentRevision: 4,
};

const snapshot = (dispose = vi.fn()) => ({ image: {}, dispose });
const bounds = { x: 0, y: 0, width: 402, height: 874 };

test.each(['generation', 'viewportWidth', 'viewportHeight', 'dpr', 'layoutRevision', 'contentRevision'] as const)(
  'rejects a presentation with mismatched %s',
  field => {
    const cache = createPresentationCache();
    cache.publish(baseKey, snapshot() as any, bounds);
    expect(() => cache.retain({ ...baseKey, [field]: baseKey[field] + 1 })).toThrow(StalePresentationError);
    cache.dispose();
  },
);

test('retained snapshots survive cache replacement until release then dispose exactly once', () => {
  const cache = createPresentationCache();
  const firstDispose = vi.fn(), secondDispose = vi.fn();
  cache.publish(baseKey, snapshot(firstDispose) as any, bounds);
  const retained = cache.retain(baseKey);
  cache.publish(baseKey, snapshot(secondDispose) as any, bounds);
  expect(firstDispose).not.toHaveBeenCalled();
  retained.release();
  retained.release();
  expect(firstDispose).toHaveBeenCalledTimes(1);
  cache.dispose();
  expect(secondDispose).toHaveBeenCalledTimes(1);
});

test('invalidated old session cannot replace a new presentation even after the old capture resolves',()=>{
 const cache=createPresentationCache(),old=vi.fn(),fresh=vi.fn();
 cache.invalidateRoute('/',1);cache.publish({...baseKey,generation:2},snapshot(fresh) as any,bounds);
 cache.publish(baseKey,snapshot(old) as any,bounds);
 expect(old).toHaveBeenCalledTimes(1);expect(cache.retain({...baseKey,generation:2}).snapshot.dispose).toBe(fresh);
 expect(()=>cache.retain(baseKey)).toThrow(StalePresentationError);
});
test('cache exit preserves a borrowed snapshot until its idempotent release',()=>{
 const cache=createPresentationCache(),dispose=vi.fn();cache.publish(baseKey,snapshot(dispose) as any,bounds);
 const loan=cache.retain(baseKey);cache.dispose();expect(dispose).not.toHaveBeenCalled();
 loan.release();loan.release();expect(dispose).toHaveBeenCalledTimes(1);
});
test('failed decoration installation releases its borrowed root before business fallback',()=>{
 const cache=createPresentationCache(),dispose=vi.fn(),callback=vi.fn();cache.publish(baseKey,snapshot(dispose) as any,bounds);
 try{navigateFromPresentationCache({cache,rootKey:baseKey,sharedKeys:[],motion:{} as any,install(){throw Error('fault');},callback});}catch{callback();}
 cache.dispose();expect(callback).toHaveBeenCalledTimes(1);expect(dispose).toHaveBeenCalledTimes(1);
});
test('ordinary native navigation does not capture root or registered screenshots',async()=>{
 native.make.mockReset();(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const host=document.createElement('div'),root=createRoot(host),callback=vi.fn();
 await act(async()=>root.render(createElement(SourceRouteTransition,{currentPath:'/store'},createElement(SourceRouteAction,{motion:getSourceMotion('188:16337','ON_CLICK')!,onPress:callback,canonicalTarget:'/settings',children:(press)=>createElement('button',{onClick:press},'go')}))));
 await act(async()=>host.querySelector('button')!.click());expect(callback).toHaveBeenCalledTimes(1);expect(native.make).not.toHaveBeenCalled();
 act(()=>root.unmount());
});
const ref={current:{measureInWindow:(done:Function)=>done(0,0,100,50)} as any};
test('explicit audit capture remains available and releases exactly once',async()=>{
 const dispose=vi.fn();native.make.mockResolvedValueOnce({dispose});
 const result=await captureScopedRoutePresentation(ref,{kind:'audit',isCurrent:()=>true});expect(result.status).toBe('captured');
 result.release();result.release();expect(dispose).toHaveBeenCalledTimes(1);
});
test('late local capture is disposed and capture faults return an independent status',async()=>{
 let current=true,finish!:(image:any)=>void;const dispose=vi.fn();native.make.mockReturnValueOnce(new Promise(resolve=>finish=resolve));
 const pending=captureScopedRoutePresentation(ref,{kind:'local-effect',isCurrent:()=>current});
 await vi.waitFor(()=>expect(finish).toBeTypeOf('function'));current=false;finish({dispose});
 const late=await pending;expect(late.status).toBe('stale');late.release();expect(dispose).toHaveBeenCalledTimes(1);
 vi.stubGlobal('requestAnimationFrame',(done:Function)=>done(0));native.make.mockRejectedValue(Error('fault'));
 try{const failed=await captureScopedRoutePresentation(ref,{kind:'audit',isCurrent:()=>true});expect(failed.status).toBe('failed');failed.release();}finally{vi.unstubAllGlobals();}
});
test('atomic capture taps cannot claim complete fault and audit input coverage',()=>{
 const scenario=loadScenarioRegistry().scenarios.find((row:any)=>row.name==='navigation-capture');
 expect(compileScenarioInput({scenario,appId:'cn.elliotttzhang.intellideploy',platform:'android'})).toMatchObject({status:'NOT_RUN',commands:[],flow:null});
});
