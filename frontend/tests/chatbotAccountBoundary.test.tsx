// @vitest-environment happy-dom
import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,expect,test,vi} from 'vitest';
const state=vi.hoisted(()=>({token:'a',listeners:new Set<(token:string|null)=>void>(),focus:null as null|(()=>void|(()=>void)),view:null as any,resolve:null as null|((value:any)=>void),pending:false}));
vi.mock('react-native',()=>({AppState:{currentState:'active',addEventListener:()=>({remove(){}})}}));
vi.mock('expo-router',()=>({useRouter:()=>({push:vi.fn(),replace:vi.fn(),back:vi.fn()}),useLocalSearchParams:()=>({}),useFocusEffect:(callback:()=>void|(()=>void))=>{state.focus=callback;React.useEffect(callback,[callback]);}}));
vi.mock('react-native-safe-area-context',()=>({useSafeAreaInsets:()=>({top:44,bottom:0,left:0,right:0})}));
vi.mock('@react-native-async-storage/async-storage',()=>({default:{getItem:async()=>state.token==='a'?'owned-a-app':null,setItem:vi.fn()}}));
vi.mock('../services/workspaceStorage',()=>({readDraft:async(key:string)=>key.includes(':1:')?{content:'private-a-draft',operationId:'a'}:null,saveDraft:vi.fn(),clearDraft:vi.fn()}));
vi.mock('../services/api',()=>({authAPI:{getToken:async()=>state.token,getMe:()=>state.pending?new Promise(resolve=>{state.resolve=resolve;}):Promise.resolve({data:{id:state.token==='a'?1:2}}),subscribe:(listener:(token:string|null)=>void)=>{state.listeners.add(listener);return()=>state.listeners.delete(listener);}},phase1Api:{getPolicy:async()=>({failed_usage_rule:'local'}),getBalance:async()=>({available_units:10})}}));
vi.mock('../features/chatbot/CreateWorkspaceView',()=>({ChatbotPage:({children}:React.PropsWithChildren)=><>{children}</>,CreateWorkspaceView:(props:any)=>{state.view=props;return <div>{props.prompt}</div>;}}));
import ChatbotScreen from '../screens/chatbot/ChatbotScreen';
let dispose:(()=>Promise<void>)|null=null;
afterEach(async()=>{await dispose?.();dispose=null;state.pending=false;state.token='a';state.resolve=null;state.listeners.clear();});
async function mount(){(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;const host=document.createElement('div');document.body.append(host);const root=createRoot(host);await act(async()=>root.render(<ChatbotScreen/>));dispose=async()=>{await act(async()=>root.unmount());host.remove();};}
test('refocusing under another account clears old draft and last-app before the new request resolves',async()=>{
 await mount();expect(state.view.prompt).toBe('private-a-draft');expect(state.view.lastApp).toBe('owned-a-app');
 state.token='b';state.pending=true;
 await act(async()=>{state.focus?.();});
 expect(state.view.prompt).toBe('');expect(state.view.lastApp).toBeNull();expect(state.view.editable).toBe(false);
});
test('focused session replacement ignores the previous account response and reloads the replacement owner',async()=>{
 state.pending=true;await mount();const old=state.resolve!;
 state.token='b';state.pending=false;
 await act(async()=>{state.listeners.forEach(listener=>listener('b'));});
 await act(async()=>{old({data:{id:1}});});
 expect(state.view.prompt).toBe('');expect(state.view.lastApp).toBeNull();expect(state.view.editable).toBe(true);
});
