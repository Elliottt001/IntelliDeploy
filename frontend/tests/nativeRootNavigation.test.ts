// @vitest-environment happy-dom
import {expect,test,vi} from 'vitest';
import {act,createElement,useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach} from 'vitest';
const host = vi.hoisted(()=>({platform:'ios',path:'/store',url:null as string|null,token:null as string|null,
 listener:null as null|((token:string|null)=>void),options:null as any,replacements:[] as unknown[],mounts:0,unmounts:0,stack:['/store','/settings'],ownershipChange:null as null|((owner:any,scope:object)=>void)}));
vi.mock('react-native',async()=>({...await vi.importActual<any>('react-native-web'),Platform:{get OS(){return host.platform;},select:(values:any)=>values[host.platform]??values.default},LogBox:{ignoreLogs(){}}}));
vi.mock('expo-font',()=>({useFonts:()=>[true]}));
vi.mock('expo-linking',()=>({useLinkingURL:()=>host.url}));
vi.mock('../theme/fonts',()=>({mobileFontAssets:{}}));
vi.mock('../services/api',()=>({authAPI:{getToken:async()=>host.token,subscribe:(listener:any)=>{host.listener=listener;return()=>{host.listener=null;};}}}));
vi.mock('../components/mobile/SourceRouteTransition',()=>({SourceRouteTransition:({children,onOwnershipChange}:any)=>{host.ownershipChange=onOwnershipChange;useEffect(()=>{host.mounts++;return()=>{host.unmounts++;};},[]);return children;}}));
vi.mock('../components/mobile/glass/BackdropCaptureProvider',()=>({BackdropCaptureProvider:({children}:any)=>children,renderBackdropScreen:({children}:any)=>children}));
vi.mock('react-native-safe-area-context',()=>({useSafeAreaInsets:()=>({top:0,bottom:0,left:0,right:0})}));
vi.mock('../components/mobile',()=>({AppBackground:({children}:any)=>children,GlassCard:({children}:any)=>children,CircleAction:({onPress,testID}:any)=>createElement('button',{'data-testid':testID,onClick:onPress},'back')}));
vi.mock('expo-router',()=>{
 function Stack({children,screenOptions}:any){host.options=screenOptions;return createElement('main',null,children);}
 Stack.Screen=({name}:any)=>createElement('output',{'data-route':name});
 Stack.Protected=({children,guard}:any)=>createElement('section',{'data-guard':String(guard)},guard?children:null);
 return {Stack,useRouter:()=>({replace:(value:unknown)=>host.replacements.push(value),canGoBack:()=>host.stack.length>1,back:()=>host.stack.pop()}),usePathname:()=>host.path};
});
import RootLayout from '../app/_layout';
import AuthSupportPage from '../features/auth/AuthSupportPage';
import {nativeTransitionPolicy} from '../features/navigation/nativeTransitionPolicy';
import {navigateMobileRoute} from '../features/navigation/nativeRootNavigation';
const roots=new Set<ReturnType<typeof createRoot>>();
beforeEach(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;host.platform='ios';host.path='/store';host.url=null;host.token=null;host.options=null;host.listener=null;host.replacements=[];host.mounts=0;host.unmounts=0;host.ownershipChange=null;});
afterEach(()=>{act(()=>roots.forEach(root=>root.unmount()));roots.clear();document.body.innerHTML='';});
async function mount(){const element=document.createElement('div');document.body.append(element);const root=createRoot(element);roots.add(root);await act(async()=>root.render(createElement(RootLayout)));return{element,root};}
function options(name:string){return typeof host.options==='function'?host.options({route:{name,params:{}}}):host.options;}
test('returning home unwinds retained native screens without changing browser history',()=>{
 const router={push:vi.fn(),dismissTo:vi.fn()};
 navigateMobileRoute(router,'/','android');expect(router.dismissTo).toHaveBeenCalledWith('/');expect(router.push).not.toHaveBeenCalled();
 navigateMobileRoute(router,'/store','android');expect(router.push).toHaveBeenLastCalledWith('/store');
 navigateMobileRoute(router,'/','web');expect(router.push).toHaveBeenLastCalledWith('/');
});

test.each(['ios','android'])('ordinary %s stack restores platform animation and does not suppress return gestures',async platform=>{
 host.platform=platform;await mount();
 for(const name of ['settings','privacy','register','password-recovery','store/ranking','community/[id]','billing','notifications','library/[kind]','app-detail/[id]','login']){
  expect(options(name).animation,name).toBe('default');
  expect(options(name).gestureEnabled,name).not.toBe(false);
 }
});
test('Web retains its existing source presentation without native-stack animation',async()=>{host.platform='web';await mount();expect(options('settings').animation).toBe('none');});
test('native protected next is redirected once and consumed once after login',async()=>{
 host.path='/login';host.url='intellideploy://app-detail/owned-app';const{root}=await mount();
 expect(host.replacements).toEqual([{pathname:'/login',params:{next:'/app-detail/owned-app'}}]);
 await act(async()=>{host.token='A';host.listener?.('A');});
 expect(host.replacements.at(-1)).toBe('/app-detail/owned-app');
 const count=host.replacements.length;
 await act(async()=>root.render(createElement(RootLayout)));
 expect(host.replacements).toHaveLength(count);
});
test('account A to B remounts the presentation owner and keeps protected screens guarded',async()=>{
 host.token='A';host.path='/chatbot';const{element}=await mount();const mounted=host.mounts;
 await act(async()=>host.listener?.('B'));
 expect(host.mounts).toBe(mounted+1);expect(host.unmounts).toBe(1);
 expect(element.querySelector('[data-guard]')!.getAttribute('data-guard')).toBe('true');
 await act(async()=>host.listener?.(null));
 expect(element.querySelector('[data-route="chatbot"]')).toBeNull();
});
test('public shared detail is still outside protected guard with no login redirect',async()=>{
 host.path='/community/shared';host.url='intellideploy://community/shared';const{element}=await mount();
 expect(host.replacements).toEqual([]);expect(element.querySelector('[data-route="community/[id]"]')).not.toBeNull();
 expect(element.querySelector('[data-route="chatbot"]')).toBeNull();
});
test.each(['/store','/community','/chatbot'])('settings support back retains its %s origin instead of inventing a home route',async origin=>{
 host.stack=[origin,'/settings'];const element=document.createElement('div');document.body.append(element);const root=createRoot(element);roots.add(root);
 await act(async()=>root.render(createElement(AuthSupportPage,{title:'settings'})));
 act(()=>element.querySelector<HTMLButtonElement>('[data-testid="support-back"]')!.click());
 expect(host.stack).toEqual([origin]);expect(host.replacements).toEqual([]);
});
test('special policy identifies exact source recipes without claiming default SMART/spring compatibility',()=>{
 expect(nativeTransitionPolicy('/','/chatbot?draft=fixture')).toEqual({animation:'default',needsLiveAdapter:true,recipeKey:'source:["188:16337","180:14868","ON_CLICK","NAVIGATE","164:6118"]'});
 expect(nativeTransitionPolicy('/chatbot','/')).toEqual({animation:'default',needsLiveAdapter:true,recipeKey:'source:["845:3503","392:4025","ON_CLICK","NAVIGATE","266:21147"]'});
 expect(nativeTransitionPolicy('/store','/settings')).toEqual({animation:'default',needsLiveAdapter:false,recipeKey:null});
 expect(nativeTransitionPolicy('/chatbot','/community/shared')).toEqual({animation:'default',needsLiveAdapter:false,recipeKey:null});
});
test.each(['/app-gallery','/community'])('unadapted %s return retains platform fallback rather than disabling all motion',async origin=>{
 host.token='A';host.path=origin;await mount();
 expect(options('index').animation).toBe('default');
 expect(nativeTransitionPolicy(origin,'/').needsLiveAdapter).toBe(true);
});
test('cold or direct-router representative navigation keeps platform fallback without an installed live owner',async()=>{
 host.token='A';host.path='/';await mount();expect(options('chatbot').animation).toBe('default');
});
test('only the actual live owner suppresses duplicate platform animation and old-scope cleanup cannot clear it',async()=>{
 host.token='A';host.path='/';await mount();const owner={},older={};
 act(()=>host.ownershipChange?.({owner,from:'/',to:'/chatbot'},owner));
 expect(options('chatbot').animation).toBe('none');
 act(()=>host.ownershipChange?.(null,older));expect(options('chatbot').animation).toBe('none');
 act(()=>host.ownershipChange?.(null,owner));expect(options('chatbot').animation).toBe('default');
});
