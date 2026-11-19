// @vitest-environment happy-dom
import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {expect,test,vi} from 'vitest';
const state=vi.hoisted(()=>({stackMounts:0,replace:vi.fn(),token:null as string|null,header:undefined as boolean|undefined,path:'/',url:null as string|null,fonts:true,listener:null as null|((token:string|null)=>void),retainedOwner:null as string|null,holdToken:false,rejectToken:null as null|(()=>void),protectedGuard:false}));
vi.mock('expo-router',()=>{const Stack=({children}:React.PropsWithChildren)=>{const [owner]=React.useState(state.token);state.retainedOwner=owner;return <>{children}</>;};Stack.Screen=({name,options}:{name:string;options?:{headerShown?:boolean}})=>{if(name==='index'){state.stackMounts++;state.header=options?.headerShown;}return null;};Stack.Protected=({guard,children}:{guard:boolean}&React.PropsWithChildren)=>{state.protectedGuard=guard;return guard?<>{children}</>:null;};return {Stack,usePathname:()=>state.path,useRouter:()=>({replace:state.replace})};});
vi.mock('expo-linking',()=>({useLinkingURL:()=>state.url}));
vi.mock('expo-font',()=>({useFonts:()=>[state.fonts]}));
vi.mock('react-native',()=>({Platform:{OS:'ios'},LogBox:{ignoreLogs(){}},View:({children}:React.PropsWithChildren)=><div>{children}</div>,ActivityIndicator:()=> <span>loading</span>}));
vi.mock('../components/mobile/SourceRouteTransition',()=>({SourceRouteTransition:({children}:React.PropsWithChildren)=><>{children}</>}));
vi.mock('../components/mobile/glass/BackdropCaptureProvider',()=>({BackdropCaptureProvider:({children}:React.PropsWithChildren)=><>{children}</>,renderBackdropScreen:({children}:React.PropsWithChildren)=><>{children}</>}));
vi.mock('../services/api',()=>({authAPI:{getToken:()=>state.holdToken?new Promise<string|null>((_,reject)=>{state.rejectToken=()=>reject(new Error("old secure read failed"));}):Promise.resolve(state.token),subscribe:(listener:(token:string|null)=>void)=>{state.listener=listener;return()=>{state.listener=null;};}}}));
import RootLayout from '../app/_layout';
test('unauthenticated cold launch never mounts a protected view tree before redirect',async()=>{
 (globalThis as typeof globalThis & {IS_REACT_ACT_ENVIRONMENT:boolean}).IS_REACT_ACT_ENVIRONMENT=true;
 const host=document.createElement('div');document.body.append(host);const root=createRoot(host);
 await act(async()=>root.render(<RootLayout/>));
 expect(state.replace).toHaveBeenCalledWith({pathname:'/login',params:{next:'/'}});
 expect(state.stackMounts).toBe(0);
 await act(async()=>root.unmount());host.remove();
});
test('native protected-route fallback retains the incoming owned detail as safe next',async()=>{
 state.path='/login';state.url='intellideploy://app-detail/owned-app';state.token=null;state.stackMounts=0;state.replace.mockClear();
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;const host=document.createElement('div');document.body.append(host);const root=createRoot(host);
 try{await act(async()=>root.render(<RootLayout/>));
  expect(state.replace).toHaveBeenCalledWith({pathname:'/login',params:{next:'/app-detail/owned-app'}});
  expect(state.stackMounts).toBe(0);
 }finally{await act(async()=>root.unmount());host.remove();state.path='/';state.url=null;}
});

test('native authenticated home uses its source header without an extra Stack header',async()=>{
 state.token='fixture';state.stackMounts=0;state.header=undefined;
 (globalThis as typeof globalThis & {IS_REACT_ACT_ENVIRONMENT:boolean}).IS_REACT_ACT_ENVIRONMENT=true;
 const host=document.createElement('div');document.body.append(host);const root=createRoot(host);
 await act(async()=>root.render(<RootLayout/>));
 expect(state.stackMounts).toBeGreaterThan(0);expect(state.header).toBe(false);
 await act(async()=>root.unmount());host.remove();state.token=null;
});
test('a stored native session restores the protected launch link after Stack fallback',async()=>{
 state.token='fixture';state.path='/';state.url='intellideploy://notifications';state.replace.mockClear();
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;const host=document.createElement('div');document.body.append(host);const root=createRoot(host);
 try{await act(async()=>root.render(<RootLayout/>));
  expect(state.replace).toHaveBeenCalledWith('/notifications');
 }finally{await act(async()=>root.unmount());host.remove();state.token=null;state.url=null;state.path='/';}
});
test('native link restoration waits for fonts and the protected Stack to mount',async()=>{
 state.token='fixture';state.path='/';state.url='intellideploy://notifications';state.fonts=false;state.replace.mockClear();state.stackMounts=0;
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;const host=document.createElement('div');document.body.append(host);const root=createRoot(host);
 try{await act(async()=>root.render(<RootLayout/>));
  expect(state.replace).not.toHaveBeenCalled();expect(state.stackMounts).toBe(0);
  state.fonts=true;await act(async()=>root.render(<RootLayout/>));
  expect(state.replace).toHaveBeenCalledWith('/notifications');expect(state.stackMounts).toBeGreaterThan(0);
 }finally{await act(async()=>root.unmount());host.remove();state.token=null;state.url=null;state.path='/';state.fonts=true;}
});
test('replacing an authenticated session discards the previous navigator and presentation scope',async()=>{
 state.token='account-a';state.path='/';state.url=null;
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;const host=document.createElement('div');document.body.append(host);const root=createRoot(host);
 try{
  await act(async()=>root.render(<RootLayout/>));expect(state.retainedOwner).toBe('account-a');
  state.token='account-b';await act(async()=>state.listener?.('account-b'));
  expect(state.retainedOwner).toBe('account-b');
 }finally{await act(async()=>root.unmount());host.remove();state.token=null;}
});

test('an old bootstrap storage failure cannot override a replacement session event',async()=>{
 state.holdToken=true;state.token=null;state.path='/';state.url=null;
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;const host=document.createElement('div');document.body.append(host);const root=createRoot(host);
 try{
  await act(async()=>root.render(<RootLayout/>));state.token='account-b';
  await act(async()=>{state.listener?.('account-b');state.rejectToken?.();});
  expect(state.protectedGuard).toBe(true);
 }finally{await act(async()=>root.unmount());host.remove();state.token=null;state.holdToken=false;state.rejectToken=null;}
});
