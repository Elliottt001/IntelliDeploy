/** @vitest-environment happy-dom */
import {act,createElement,forwardRef,useEffect,useImperativeHandle} from 'react';
import {createRoot} from 'react-dom/client';
import {expect,test,vi} from 'vitest';
const auxiliary=vi.hoisted(()=>({platform:'ios',keyboard:null as any,scroll:null as any,back:vi.fn(),replace:vi.fn(),canBack:true,focus:false,input:null as any,request:vi.fn()}));
vi.mock('expo-crypto',()=>({randomUUID:()=> 'local-unused-operation'}));
vi.mock('../services/api',()=>({authAPI:{requestPasswordRecovery:auxiliary.request},phase1Api:{}}));
vi.mock('../components/mobile/GlassCard',()=>({GlassCard:({children}:any)=>children}));
vi.mock('../components/mobile/VisualPendingSection',()=>({VisualPendingSection:({children}:any)=>children}));
vi.mock('../components/mobile/ErrorState',()=>({ErrorState:()=>null}));
vi.mock('expo-router',()=>({Stack:{Screen:()=>null},useRouter:()=>({canGoBack:()=>auxiliary.canBack,back:auxiliary.back,replace:auxiliary.replace,push:vi.fn()}),useLocalSearchParams:()=>({}),useFocusEffect:(effect:any)=>useEffect(()=>auxiliary.focus?effect():undefined,[effect])}));
vi.mock('react-native-safe-area-context',()=>({useSafeAreaInsets:()=>({top:20,bottom:34,left:0,right:0})}));
vi.mock('../components/mobile',async()=>({AppBackground:({children,testID}:any)=>createElement('div',{'data-testid':testID},children),BrandHeader:()=>createElement('div',null,'brand'),GlassCard:({children}:any)=>children,CircleAction:({onPress,testID,accessibilityLabel,style}:any)=>createElement('button',{onClick:onPress,'data-testid':testID,'aria-label':accessibilityLabel,style},'back')}));
vi.mock('../components/mobile/BrandHeader',()=>({BrandHeader:()=>createElement('div',null,'brand')}));
vi.mock('../components/mobile/AppBackground',()=>({AppBackground:({children}:any)=>children}));
vi.mock('react-native',async()=>{
 const web=await vi.importActual<any>('react-native-web');
 return {...web,TextInput:({onChangeText,testID}:any)=>{auxiliary.input=onChangeText;return createElement('input',{'data-testid':testID});},Platform:{get OS(){return auxiliary.platform;},select:(values:any)=>values[auxiliary.platform]??values.default},KeyboardAvoidingView:({children,...props}:any)=>{auxiliary.keyboard=props;return createElement('div',null,children);},ScrollView:({children,...props}:any)=>{auxiliary.scroll=props;return createElement('div',{'data-testid':props.testID},children);},View:forwardRef(({children,pointerEvents,testID}:any,ref:any)=>{
  useImperativeHandle(ref,()=>({measureInWindow:(done:any)=>done(0,0,402,874)}));
  return createElement('div',{'data-testid':testID,'data-pointer-events':pointerEvents},children);
 }),AppState:{currentState:'active',addEventListener:()=>({remove(){}})},AccessibilityInfo:{isReduceMotionEnabled:()=>Promise.resolve(false),addEventListener:()=>({remove(){}})}};
});
vi.mock('../components/mobile/sourceRouteSnapshot',()=>({captureRoutePresentation:()=>Promise.resolve(null),measureRouteNode:()=>Promise.resolve({x:0,y:0,width:402,height:874}),RouteSnapshotView:()=>null}));
import {SourceRouteTransition,SourceRouteAction} from '../components/mobile/SourceRouteTransition';
import {getSourceMotion} from '../design/sourceMotionEvidence';
import AuthSupportPage from '../features/auth/AuthSupportPage';
import PrivacyScreen from '../screens/legal/PrivacyScreen';
import RegisterScreen from '../screens/register/RegisterScreen';
import BillingScreen from '../screens/billing/BillingScreen';
import PasswordRecoveryScreen from '../screens/auth/PasswordRecoveryScreen';
import {compileScenarioInput,loadScenarioRegistry} from '../scripts/mobile-remediation-evidence.mjs';
test.each(['/privacy','/settings','/password-recovery'])('auxiliary %s remains touchable when its optional snapshot fails',async path=>{
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const host=document.createElement('div');document.body.append(host);const root=createRoot(host);
 try {
  await act(async()=>root.render(createElement(SourceRouteTransition,{currentPath:path},createElement('button',null,'返回'))));
  expect(host.querySelector('[data-testid="source-route-presentation"]')?.getAttribute('data-pointer-events')).toBe('auto');
 }finally{act(()=>root.unmount());host.remove();}
});
test.each(['ios','android'])('shared %s keyboard viewport stays bounded without duplicate keyboard insets',async platform=>{
 auxiliary.platform=platform;(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;const host=document.createElement('div'),root=createRoot(host);
 try{await act(async()=>root.render(createElement(AuthSupportPage,{title:'large title'},createElement('input',{'aria-label':'input'}))));
 expect(auxiliary.keyboard.behavior).toBe(platform==='ios'?'padding':'height');
 expect(auxiliary.scroll.style).toMatchObject({flex:1});expect(auxiliary.scroll.keyboardShouldPersistTaps).toBe('handled');
 expect(auxiliary.scroll.automaticallyAdjustKeyboardInsets).toBe(false);expect(auxiliary.scroll.contentContainerStyle.paddingBottom).toBeGreaterThanOrEqual(58);
 expect(auxiliary.scroll.keyboardDismissMode).toBe(platform==='ios'?'interactive':'on-drag');
 expect(host.querySelector('[data-testid="support-back"]')?.getAttribute('aria-label')).toBe('返回');
 }finally{act(()=>root.unmount());auxiliary.platform='ios';}
});
test('support back preserves stack origin and only falls back to login without an origin',async()=>{
 const host=document.createElement('div'),root=createRoot(host);auxiliary.back.mockClear();auxiliary.replace.mockClear();auxiliary.canBack=true;
 try{await act(async()=>root.render(createElement(AuthSupportPage,{title:'settings'})));
 act(()=>host.querySelector<HTMLButtonElement>('button')!.click());expect(auxiliary.back).toHaveBeenCalledTimes(1);expect(auxiliary.replace).not.toHaveBeenCalled();
 auxiliary.canBack=false;act(()=>host.querySelector<HTMLButtonElement>('button')!.click());expect(auxiliary.replace).toHaveBeenCalledWith('/login');
 }finally{act(()=>root.unmount());auxiliary.canBack=true;}
});
test('privacy retains readable long text, headings and reading does not imply consent',async()=>{
 const host=document.createElement('div'),root=createRoot(host);
 try{await act(async()=>root.render(createElement(PrivacyScreen)));expect(host.textContent).toContain('阅读本页与登录页勾选同意是两个独立操作');expect(host.textContent).toContain('找回服务未配置');expect(host.querySelectorAll('[role="heading"]').length).toBeGreaterThanOrEqual(4);}finally{act(()=>root.unmount());}
});
test.each([RegisterScreen,BillingScreen])('workspace auxiliary page consumes shared keyboard/back while preserving brand/navigation',async Page=>{
 const host=document.createElement('div'),root=createRoot(host);
 try{await act(async()=>root.render(createElement(Page)));expect(host.querySelector('[data-testid="workspace-background"]')).not.toBeNull();expect(host.querySelector('[data-testid="support-back"]')).not.toBeNull();expect(host.querySelector('[data-testid="support-scroll"]')).not.toBeNull();expect(host.textContent).toContain('brand');expect(host.textContent).toContain('应用社区');}finally{act(()=>root.unmount());}
});
test('atomic auxiliary taps cannot certify large-font keyboard or screen-reader ordering',()=>{
 const scenario=loadScenarioRegistry().scenarios.find((row:any)=>row.name==='auxiliary-accessibility');
 expect(compileScenarioInput({scenario,appId:'cn.elliotttzhang.intellideploy',platform:'android'})).toMatchObject({status:'NOT_RUN',commands:[],flow:null});
});
test('current recovery unavailable service remains an error and never fakes delivery or success',async()=>{
 auxiliary.focus=true;auxiliary.request.mockReset().mockRejectedValue(Error('恢复服务未配置'));
 const host=document.createElement('div'),root=createRoot(host);
 try{await act(async()=>root.render(createElement(PasswordRecoveryScreen)));act(()=>auxiliary.input('owner@example.invalid'));
 await act(async()=>host.querySelector<HTMLElement>('[data-testid="recovery-request"]')!.click());
 expect(auxiliary.request).toHaveBeenCalledTimes(1);expect(host.textContent).toContain('恢复服务未配置');
 expect(host.querySelector('[data-testid="recovery-code"]')).toBeNull();expect(host.textContent).not.toContain('密码已重置');
 }finally{act(()=>root.unmount());auxiliary.focus=false;}
});
test('only source transitions wait for snapshots while ordinary native controls stay touchable',async()=>{
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;const host=document.createElement('div');document.body.append(host);const root=createRoot(host);
 try{await act(async()=>root.render(createElement(SourceRouteTransition,{currentPath:'/'},
  createElement(SourceRouteAction,{motion:getSourceMotion('825:5828','ON_CLICK')!,onPress:()=>{},children:(_press:()=>void,ready:boolean)=>createElement('button',{disabled:!ready},'源转场')}))));
 expect(host.querySelector('[data-testid="source-route-presentation"]')?.getAttribute('data-pointer-events')).toBe('auto');
 expect(host.querySelector('button')?.disabled).toBe(true);
 }finally{act(()=>root.unmount());host.remove();}
});
