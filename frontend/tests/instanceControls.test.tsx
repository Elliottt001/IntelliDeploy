/** @vitest-environment happy-dom */
import {act,createElement} from 'react';
import {createRoot} from 'react-dom/client';
import {expect,test,vi} from 'vitest';
(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
vi.mock('react-native',()=>vi.importActual('react-native-web'));
vi.mock('expo-router',()=>({useRouter:()=>({push:vi.fn(),replace:vi.fn()})}));
const api=vi.hoisted(()=>({start:vi.fn(),me:vi.fn(),restore:null as null|(()=>void)}));
vi.mock('../services/api',()=>({phase1Api:{startInstance:api.start},authAPI:{getMe:api.me}}));
vi.mock('../services/workspaceStorage',()=>({saveDraft:vi.fn(),clearDraft:vi.fn()}));
vi.mock('../services/jobPolling',()=>({subscribeJob:vi.fn()}));
vi.mock('../components/mobile/GlassCard',()=>({GlassCard:({children}:any)=>createElement('div',null,children)}));
vi.mock('../components/mobile/ErrorState',()=>({ErrorState:()=>null}));
vi.mock('../components/WorkspacePage',()=>({workspaceStyles:{},Action:({label,testID,disabled,onPress}:any)=>{if(testID==='start-instance')api.restore=onPress;return createElement('button',{'data-testid':testID,'aria-disabled':disabled,disabled,onClick:onPress},label);}}));
import InstanceControls from '../components/InstanceControls';
test('external callback unsupported explains boundary and cannot restore a managed instance',()=>{
 const container=document.createElement('div'),root=createRoot(container);
 act(()=>root.render(createElement(InstanceControls,{app:{id:'external',instance:{id:'i',status:'STOPPED',stop_reason:'EXTERNAL_CALLBACK_UNSUPPORTED'}} as any,reload:async()=>{}})));
 expect(container.textContent).toContain('外部回调');
 const start=container.querySelector<HTMLElement>('[data-testid="start-instance"]')!;
 expect(start.getAttribute('aria-disabled')).toBe('true');
 act(()=>{start.click();api.restore?.();});expect(api.me).not.toHaveBeenCalled();expect(api.start).not.toHaveBeenCalled();
 act(()=>root.unmount());
});
