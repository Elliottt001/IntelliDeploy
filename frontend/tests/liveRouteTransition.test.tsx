// @vitest-environment happy-dom
import {act, createElement, forwardRef, useContext, useEffect, useImperativeHandle, useState} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, beforeEach, expect, test, vi} from 'vitest';
import {getSourceMotion} from '../design/sourceMotionEvidence';
import {sampleSourceEasing} from '../features/navigation/sourceMotionPolicy';
import {compileScenarioInput,loadScenarioRegistry} from '../scripts/mobile-remediation-evidence.mjs';

const driver = vi.hoisted(() => ({
  now: 0, capture: vi.fn(), app: new Set<(state: string) => void>(),
  animations: [] as Array<{value: any; from: number; config: any; stopped: boolean; complete?: (result: {finished: boolean}) => void}>,
  layouts: true, styles: new Map<string, any>(),
  ownership: [] as any[],
}));
vi.mock('react-native', async () => {
  const web = await vi.importActual<any>('react-native-web');
  const View = forwardRef(({children, testID, style, onLayout}: any, ref: any) => {
    const bounds = testID === 'chat-header' ? [27, 47, 334, 38] : [14, 47, 347, 38];
    useImperativeHandle(ref, () => ({measureInWindow: (done: Function) => {
      let [x,y,width,height]=bounds;
      for(const layer of [style].flat(Infinity).filter(Boolean))for(const transform of layer.transform??[]){
        if(transform.translateX)x+=typeof transform.translateX==='number'?transform.translateX:transform.translateX.__getValue();
        if(transform.translateY)y+=typeof transform.translateY==='number'?transform.translateY:transform.translateY.__getValue();
      }
      done(...(driver.layouts?[x,y,width,height]:[0,0,0,0]));
    }}));
    useEffect(() => {onLayout?.();}, [testID]);
    if (testID) driver.styles.set(testID, style);
    return createElement('div', {'data-testid': testID}, children);
  });
  return {...web, View, Platform: {OS: 'ios'}, useWindowDimensions:()=>({width:402,height:874,scale:3,fontScale:1}),
    Animated: {...web.Animated, View, timing: (value: any, config: any) => {
      const animation = {value, from: value.__getValue(), config, stopped: false, complete: undefined as undefined | ((result: {finished: boolean}) => void)};
      driver.animations.push(animation);
      return {start: (complete: any) => {animation.complete = complete;}, stop: () => {animation.stopped = true;}};
    }},
    AppState: {currentState: 'active', addEventListener: (_event: string, listener: (state: string) => void) => {driver.app.add(listener); return {remove: () => driver.app.delete(listener)};}},
    AccessibilityInfo: {isReduceMotionEnabled: async () => false, addEventListener: () => ({remove() {}})},
  };
});
vi.mock('../components/mobile/sourceRouteSnapshot', () => ({
  captureRoutePresentation: driver.capture,
  measureRouteNode: async (ref: any) => new Promise(resolve => {if (!ref.current) resolve(null); else ref.current.measureInWindow((x: number, y: number, width: number, height: number) => resolve({x, y, width, height}));}),
  RouteSnapshotView: () => null,
}));
import {SourceRouteTransition, useSourceRouteTransition} from '../components/mobile/SourceRouteTransition';
import {SourceRouteNode, SharedRouteContext, NativeLiveRouteContext} from '../components/mobile/sourceRouteShared';

const roots = new Set<Root>();
let contextRenders = 0;
let forcePath:(path:string)=>void;
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  driver.now = 0; driver.animations = []; driver.styles.clear(); driver.app.clear(); driver.layouts = true;
  driver.capture.mockReset().mockResolvedValue({image: {}, dispose: vi.fn()}); contextRenders = 0;driver.ownership=[];
  vi.spyOn(performance, 'now').mockImplementation(() => driver.now);
});
afterEach(() => {act(() => roots.forEach(root => root.unmount())); roots.clear(); document.body.innerHTML = ''; vi.restoreAllMocks();});
function Observer() {useContext(SharedRouteContext); useContext(NativeLiveRouteContext); contextRenders++; return null;}
function Harness({initial = '/',entryOwner='188:16337'}: {initial?: string;entryOwner?:string}) {
  const [path, setPath] = useState(initial);
  forcePath=setPath;
  function Page() {
    const navigate = useSourceRouteTransition();
    return createElement('main', null,
      createElement(Observer),
      createElement(SourceRouteNode, {sourceNodeId: path === '/' ? '270:26267' : '845:3502', testID: path === '/' ? 'home-header' : 'chat-header', style: {width: path === '/' ? 347 : 334, height: 38}},
        createElement('span', {'data-title': true}, 'A long native title that must not be stretched')),
      createElement('button', {onClick: () => navigate(getSourceMotion(path === '/' ? entryOwner : '845:3503', 'ON_CLICK'), () => setPath(path === '/' ? '/chatbot' : '/'), path === '/' ? '/chatbot' : '/')}, 'go'),
      createElement('button', {'data-detour': true, onClick: () => navigate(null, () => setPath('/settings'), '/settings')}, 'detour'));
  }
  return createElement(SourceRouteTransition, {currentPath: path,onOwnershipChange:(owner:any)=>driver.ownership.push(owner)} as any, createElement(Page));
}
async function mount(initial = '/',entryOwner='188:16337') {
  const element = document.createElement('div'); document.body.append(element);
  const root = createRoot(element); roots.add(root);
  await act(async () => root.render(createElement(Harness, {initial,entryOwner})));
  return {element, root};
}
function animation() {return driver.animations.at(-1)!;}
function liveStyles(testID:string){return driver.styles.get(testID+'-live')??driver.styles.get(testID);}
function sample(fraction: number) {
  const a = animation(); driver.now += a.config.duration * fraction;
  act(() => a.value.setValue(a.from + (a.config.toValue - a.from) * a.config.easing(fraction)));
}

test('representative SMART navigates once without root/shared screenshots and uses native numeric timing', async () => {
  const {element} = await mount();
  await act(async () => element.querySelector('button')!.click());
  expect(element.querySelector('[data-testid="chat-header"]')).not.toBeNull();
  expect(driver.capture).not.toHaveBeenCalled();
  expect(animation().config.useNativeDriver).toBe(true);
  expect(animation().config.duration).toBeCloseTo(600.0000238418579, 6);
  expect(animation().config.easing(.25)).toBeCloseTo(sampleSourceEasing(getSourceMotion('188:16337', 'ON_CLICK')!, .25), 8);
});
test('source slide return keeps the 1022ms spring recipe and actual overshoot', async () => {
  const {element} = await mount('/chatbot');
  await act(async () => element.querySelector('button')!.click());
  const motion = getSourceMotion('845:3503', 'ON_CLICK')!;
  expect(animation().config.useNativeDriver).toBe(true);
  expect(animation().config.duration).toBe(motion.durationMs);
  expect(animation().config.easing(.5)).toBeCloseTo(sampleSourceEasing(motion, .5), 8);
  expect(Math.max(...Array.from({length: 99}, (_, i) => animation().config.easing((i + 1) / 100)))).toBeGreaterThan(1);
});
test('the approved 164:6118 slide-right variant preserves direction and source duration on live nodes',async()=>{
 const{element}=await mount('/','266:21193');await act(async()=>element.querySelector('button')!.click());
  const transform=liveStyles('chat-header').flat(Infinity).filter(Boolean).flatMap((style:any)=>style.transform??[]);
 expect(transform[0].translateX.__getValue()).toBe(402);expect(transform[1].translateY.__getValue()).toBe(0);
 expect(animation().config.duration).toBe(getSourceMotion('266:21193','ON_CLICK')!.durationMs);
 sample(.5);expect(transform[0].translateX.__getValue()).toBeCloseTo(402*(1-sampleSourceEasing(getSourceMotion('266:21193','ON_CLICK')!,.5)),6);
});
test('frame samples do not publish React Context progress or stretch long native text', async () => {
  const {element} = await mount(); await act(async () => element.querySelector('button')!.click());
  const count = contextRenders;
  for (const fraction of [.25, .5, .75]) sample(fraction);
  expect(contextRenders).toBe(count);
  const styles = [liveStyles('chat-header')].flat(Infinity).filter(Boolean);
  for (const style of styles) for (const transform of style.transform ?? []) {
    expect(transform).not.toHaveProperty('scaleX'); expect(transform).not.toHaveProperty('scaleY');
  }
  expect(element.querySelectorAll('[data-title]')).toHaveLength(1);
});
test('midway return starts from the presented numeric value rather than resetting to zero', async () => {
  const {element} = await mount(); await act(async () => element.querySelector('button')!.click());
  sample(.5); const before = animation().value.__getValue();
  await act(async () => element.querySelector('button')!.click());
  expect(animation().from).toBeCloseTo(before, 8);
  expect(animation().config.toValue).toBe(0);
});
test('interruption preserves the numeric velocity and stale forward completion cannot clear the reverse owner', async () => {
  const {element} = await mount(); await act(async () => element.querySelector('button')!.click());
  const forward = animation(); sample(.5);
  const priorVelocity = (forward.config.easing(.5001)-forward.config.easing(.4999))/.0002/forward.config.duration;
  await act(async () => element.querySelector('button')!.click());
  const reverse = animation();
  const velocity = (reverse.config.toValue-reverse.from)*(reverse.config.easing(.00001)-reverse.config.easing(0))/.00001/reverse.config.duration;
  expect(velocity).toBeCloseTo(priorVelocity, 5);
  act(() => forward.complete?.({finished: true}));
  const transforms = [liveStyles('home-header')].flat(Infinity).filter(Boolean).flatMap((style: any) => style.transform ?? []);
  expect(transforms).toHaveLength(2);
  expect(reverse.config.duration).toBe(getSourceMotion('845:3503','ON_CLICK')!.durationMs);
});
test('a second reversal keeps the currently presented value and velocity instead of restarting the forward action',async()=>{
 const{element}=await mount();await act(async()=>element.querySelector('button')!.click());sample(.5);
 await act(async()=>element.querySelector('button')!.click());sample(.25);const old=animation(),presented=old.value.__getValue();
 const velocity=(old.config.toValue-old.from)*(old.config.easing(.2501)-old.config.easing(.2499))/.0002/old.config.duration;
 await act(async()=>element.querySelector('button')!.click());const next=animation();
 expect(next.from).toBeCloseTo(presented,8);expect(next.config.toValue).toBe(1);
 const continued=(next.config.toValue-next.from)*(next.config.easing(.00001)-next.config.easing(0))/.00001/next.config.duration;
 expect(continued).toBeCloseTo(velocity,5);
});
test('a native pathname return reverses the active owner without invoking a business callback',async()=>{
 const{element}=await mount();await act(async()=>element.querySelector('button')!.click());sample(.5);const value=animation().value.__getValue();
 await act(async()=>forcePath('/'));
 expect(animation().config.toValue).toBe(0);expect(animation().from).toBeCloseTo(value,8);
});
test('native reverse and forward work when the original plane starts at Chatbot rather than Home',async()=>{
 const{element}=await mount('/chatbot');await act(async()=>element.querySelector('button')!.click());sample(.5);const value=animation().value.__getValue();
 await act(async()=>forcePath('/chatbot'));
 expect(animation().config.toValue).toBe(0);expect(animation().from).toBeCloseTo(value,8);
 sample(.25);const reversed=animation().value.__getValue();await act(async()=>forcePath('/'));
 expect(animation().config.toValue).toBe(1);expect(animation().from).toBeCloseTo(reversed,8);
});
test('layout measured during slide is unanimated and does not contaminate the next SMART source coordinates',async()=>{
 const{element}=await mount('/chatbot');await act(async()=>element.querySelector('button')!.click());
 const slide=animation();act(()=>{slide.value.setValue(1);slide.complete?.({finished:true});});
 await act(async()=>element.querySelector('button')!.click());
 const transforms=[liveStyles('chat-header')].flat(Infinity).filter(Boolean).flatMap((style:any)=>style.transform??[]);
 expect(transforms[1].translateY.__getValue()).toBe(0);
});
test('ownership is published only for installed live transitions and released with its scope',async()=>{
 const{element,root}=await mount();await act(async()=>element.querySelector('button')!.click());
 expect(driver.ownership.at(-1)).toMatchObject({from:'/',to:'/chatbot'});
 act(()=>root.unmount());roots.delete(root);expect(driver.ownership.at(-1)).toBeNull();
});
test('detour, background and owner unmount ignore stale completion without writing a new page', async () => {
  const {element, root} = await mount(); await act(async () => element.querySelector('button')!.click());
  const old = animation();
  await act(async () => element.querySelector<HTMLButtonElement>('[data-detour]')!.click());
  const text = element.textContent;
  act(() => {old.complete?.({finished: true}); driver.app.forEach(listener => listener('background'));});
  expect(element.textContent).toBe(text);
  act(() => root.unmount()); roots.delete(root);
  expect(() => old.complete?.({finished: true})).not.toThrow();
});
test('missing live layouts never block navigation or request a fallback screenshot', async () => {
  driver.layouts = false; const {element} = await mount();
  await act(async () => element.querySelector('button')!.click());
  expect(element.querySelector('[data-testid="chat-header"]')).not.toBeNull();
  expect(driver.capture).not.toHaveBeenCalled();
});
test('atomic taps cannot certify reverse, layout-fault or approved live trajectory coverage',()=>{
 const scenario=loadScenarioRegistry().scenarios.find((row:{name:string})=>row.name==='navigation-live');
 expect(compileScenarioInput({scenario,appId:'cn.elliotttzhang.intellideploy',platform:'ios'})).toMatchObject({status:'NOT_RUN',commands:[],flow:null});
});
