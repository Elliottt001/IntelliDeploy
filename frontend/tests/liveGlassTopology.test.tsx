// @vitest-environment happy-dom
import React,{forwardRef,useLayoutEffect,useState,act} from 'react';
import {createRoot} from 'react-dom/client';
import {it,expect,vi} from 'vitest';
const state=vi.hoisted(()=>({frames:[] as FrameRequestCallback[],captures:[] as string[],disposed:0}));
async function flushScheduledFrames(start=40){for(let index=0;index<20;index++){const frame=state.frames.shift();if(!frame)break;await act(async()=>{frame(start+index*40);for(let tick=0;tick<20;tick++)await Promise.resolve();});}}
vi.mock('react-native',()=>({
 View:forwardRef<any,any>((props,ref)=>{React.useEffect(()=>props.onLayout?.({nativeEvent:{layout:{width:375,height:812}}}),[]);return <div ref={node=>{if(node)(node as any).measureInWindow=(done:Function)=>done(0,0,375,812);if(typeof ref==='function')ref(node);else if(ref)ref.current=node;}} data-root="capture">{props.children}</div>;}),
 AppState:{currentState:'active',addEventListener:()=>({remove(){}})},PixelRatio:{get:()=>2},StyleSheet:{absoluteFill:{}},useWindowDimensions:()=>({width:375,height:812}),
}));
vi.mock('@shopify/react-native-skia',()=>({makeImageFromView:async(ref:any)=>{state.captures.push(ref.current.innerHTML);return {width:()=>750,height:()=>1624,dispose(){state.disposed++;}};}}));
import {LiveGlassBackdrop,useLiveGlassBackdrop} from '../components/mobile/glass/LiveGlassBackdrop.native';
import {BackdropCaptureProvider} from '../components/mobile/glass/BackdropCaptureProvider.native';
import {useBackdropInvalidation} from '../components/mobile/glass/useBackdropInvalidation.native';
it('captures actual updated prefix siblings while current optics/foreground stay outside every capture and prior optics use parent input',async()=>{
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 globalThis.requestAnimationFrame=callback=>{state.frames.push(callback);return state.frames.length;};globalThis.cancelAnimationFrame=()=>{};
 const inputSizes:number[]=[];let set!:(value:string)=>void;
 function PriorOptics(){inputSizes.push(useLiveGlassBackdrop().layers.length);return <span>prior optical scene</span>;}
 function Commit({text}:{text:string}){const invalidation=useBackdropInvalidation('test-prefix');useLayoutEffect(()=>invalidation.contentCommitted(),[invalidation,text]);return null;}
 function Fixture(){const [text,update]=useState('REAL PRIOR TEXT');set=update;return <BackdropCaptureProvider><LiveGlassBackdrop captureId="test-prefix" mode="flow" underlay={<><span>{text}</span><PriorOptics/></>}><span>CURRENT OPTICS</span><span>CURRENT FOREGROUND</span></LiveGlassBackdrop><Commit text={text}/></BackdropCaptureProvider>;}
 const host=document.createElement('div');document.body.append(host);const root=createRoot(host);
 await act(async()=>root.render(<Fixture/>));await act(async()=>state.frames.shift()!(40));
 expect(state.captures[0]).toContain('REAL PRIOR TEXT');expect(state.captures[0]).not.toContain('CURRENT');expect(inputSizes.every(size=>size===0)).toBe(true);
 await act(async()=>set('CHANGED LIVE TEXT'));
 await flushScheduledFrames(80);
 expect(state.captures.at(-1)).toContain('CHANGED LIVE TEXT');expect(state.captures.at(-1)).not.toContain('CURRENT');
 await act(async()=>root.unmount());expect(state.disposed).toBeGreaterThan(0);host.remove();
});
it('actual Home adapters supply earlier artwork/copy to controls and the entire scroll presentation to the later footer',async()=>{
 const {HomeFooterBackdrop,HomeControlBackdrop}=await import('../features/home/HomeMotionBackdrop.native');
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;state.captures=[];state.frames=[];
 globalThis.requestAnimationFrame=callback=>{state.frames.push(callback);return state.frames.length;};globalThis.cancelAnimationFrame=()=>{};
 let change!:(next:string)=>void;const footerInputs:number[]=[];
 function Footer(){footerInputs.push(useLiveGlassBackdrop().layers.length);return <span>CURRENT FOOTER NAV</span>;}
 function Commit({text}:{text:string}){const invalidation=useBackdropInvalidation('home-control:store');useLayoutEffect(()=>invalidation.contentCommitted(),[invalidation,text]);return null;}
 function Fixture(){const [text,set]=useState('EARLIER CARD TEXT');change=set;return <BackdropCaptureProvider><HomeFooterBackdrop dependencies={['home-control:store']} scrollContent={<><span>PRIOR HEADER</span><HomeControlBackdrop cardKey="store" artwork={<span>{text}</span>}><span>CURRENT CARD CONTROL</span></HomeControlBackdrop></>}><Footer/></HomeFooterBackdrop><Commit text={text}/></BackdropCaptureProvider>;}
 const host=document.createElement('div');document.body.append(host);const root=createRoot(host);
 await act(async()=>root.render(<Fixture/>));
 await flushScheduledFrames(40);
 const local=state.captures.find(text=>text.includes('EARLIER CARD TEXT')&&!text.includes('CURRENT CARD CONTROL'));expect(local).toBeDefined();
 const footer=state.captures.find(text=>text.includes('PRIOR HEADER'));expect(footer).toContain('EARLIER CARD TEXT');expect(footer).toContain('CURRENT CARD CONTROL');expect(footer).not.toContain('CURRENT FOOTER NAV');
 expect(footerInputs.some(n=>n>0)).toBe(true);
 await act(async()=>change('UPDATED REAL CARD'));
 await flushScheduledFrames(280);
 expect(state.captures.some(text=>text.includes('PRIOR HEADER')&&text.includes('UPDATED REAL CARD'))).toBe(true);
 await act(async()=>root.unmount());host.remove();
});
