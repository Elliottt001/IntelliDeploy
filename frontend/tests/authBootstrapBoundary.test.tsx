// @vitest-environment happy-dom
import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {expect,test,vi} from 'vitest';
const state=vi.hoisted(()=>({stackMounts:0,replace:vi.fn()}));
vi.mock('expo-router',()=>{const Stack=({children}:React.PropsWithChildren)=><>{children}</>;Stack.Screen=({name}:{name:string})=>{if(name==='index')state.stackMounts++;return null;};Stack.Protected=({guard,children}:{guard:boolean}&React.PropsWithChildren)=>guard?<>{children}</>:null;return {Stack,usePathname:()=> '/',useRouter:()=>({replace:state.replace})};});
vi.mock('expo-font',()=>({useFonts:()=>[true]}));
vi.mock('react-native',()=>({Platform:{OS:'ios'},LogBox:{ignoreLogs(){}},View:({children}:React.PropsWithChildren)=><div>{children}</div>,ActivityIndicator:()=> <span>loading</span>}));
vi.mock('../components/mobile/SourceRouteTransition',()=>({SourceRouteTransition:({children}:React.PropsWithChildren)=><>{children}</>}));
vi.mock('../components/mobile/glass/BackdropCaptureProvider',()=>({BackdropCaptureProvider:({children}:React.PropsWithChildren)=><>{children}</>}));
vi.mock('../services/api',()=>({authAPI:{getToken:async()=>null,subscribe:()=>()=>{}}}));
import RootLayout from '../app/_layout';
test('unauthenticated cold launch never mounts a protected view tree before redirect',async()=>{
 (globalThis as typeof globalThis & {IS_REACT_ACT_ENVIRONMENT:boolean}).IS_REACT_ACT_ENVIRONMENT=true;
 const host=document.createElement('div');document.body.append(host);const root=createRoot(host);
 await act(async()=>root.render(<RootLayout/>));
 expect(state.replace).toHaveBeenCalledWith({pathname:'/login',params:{next:'/'}});
 expect(state.stackMounts).toBe(0);
 await act(async()=>root.unmount());host.remove();
});
