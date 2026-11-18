import {expect,test,vi,beforeEach} from 'vitest';
const native=vi.hoisted(()=>({OS:'ios',result:'sharedAction',calls:[] as unknown[]}));
vi.mock('react-native',()=>({Platform:{get OS(){return native.OS;}},Share:{sharedAction:'sharedAction',dismissedAction:'dismissedAction',share:async(payload:unknown)=>{native.calls.push(payload);return {action:native.result};}}}));
vi.mock('expo-linking',()=>({createURL:(path:string)=>'intellideploy://'+path.replace(/^\//,'')}));
import {sharePublicTarget,publicShareUrl} from '../services/publicShare';
beforeEach(()=>{native.OS='ios';native.calls=[];native.result='sharedAction';});
test('share only contains a public route without credential or private library data',async()=>{
 expect(await sharePublicTarget({kind:'publication',publicationId:'pub-1',title:'公开入口'})).toBe('shared');
 expect(native.calls).toEqual([{title:'公开入口',message:'公开入口\nintellideploy://community/pub-1',url:'intellideploy://community/pub-1'}]);
 expect(publicShareUrl({kind:'community',title:'广场'})).toBe('intellideploy://community');
});
test('share cancellation is a separate outcome and invalid public IDs are refused',async()=>{
 native.result='dismissedAction';expect(await sharePublicTarget({kind:'community',title:'广场'})).toBe('dismissed');
 expect(()=>publicShareUrl({kind:'publication',publicationId:'../private?token=x',title:'bad'})).toThrow();
});
test('browser AbortError is dismissal and missing share is explicit unsupported',async()=>{
 native.OS='web';vi.stubGlobal('window',{location:{origin:'https://public.test'}});
 vi.stubGlobal('navigator',{});expect(await sharePublicTarget({kind:'community',title:'广场'})).toBe('unsupported');
 vi.stubGlobal('navigator',{share:async()=>{throw new DOMException('Cancelled','AbortError');}});
 expect(await sharePublicTarget({kind:'community',title:'广场'})).toBe('dismissed');vi.unstubAllGlobals();
});
