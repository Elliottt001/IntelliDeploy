import {expect,test,vi} from 'vitest';
const state=vi.hoisted(()=>({token:'old',release:undefined as undefined|((response:Response)=>void)}));
vi.mock('../services/authStorage',()=>({authStorage:{getToken:async()=>state.token,clearToken:async()=>{state.token='';},clearTokenIfCurrent:async(expected:string)=>{if(state.token!==expected)return false;state.token='';return true;},setToken:async(token:string)=>{state.token=token;}}}));
import {phase1Api} from '../services/api';
test('late 401 from a previous account cannot erase the replacement session',async()=>{
 vi.stubGlobal('fetch',()=>new Promise<Response>(resolve=>{state.release=resolve;}));
 const reading=phase1Api.listMyApps();
 await vi.waitFor(()=>expect(state.release).toBeDefined());state.token='new';
 state.release!(new Response(JSON.stringify({error:{message:'old expired'}}),{status:401}));
 await expect(reading).rejects.toMatchObject({status:401});expect(state.token).toBe('new');vi.unstubAllGlobals();
});
