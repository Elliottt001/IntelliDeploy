// @vitest-environment happy-dom
import React, {act, useEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {expect, test, vi} from 'vitest';

vi.mock('react-native', () => ({View: ({children,style}: React.PropsWithChildren<{style?:React.CSSProperties|React.CSSProperties[]}>) => <div style={Object.assign({},...(Array.isArray(style)?style:[style]))}>{children}</div>}));
vi.mock('../components/mobile/glass/LiveGlassBackdrop.native', () => ({
 LiveGlassBackdrop: ({underlay, children,captureId}: {underlay: React.ReactNode; children: React.ReactNode;captureId:string}) => <div data-capture={captureId}>{underlay}{children}</div>,
 useLiveGlassBackdrop:()=>({image:null,root:null,layers:[],nodeIds:[],captureRevision:0,revision:0,status:'waiting',error:null,lastFrameAt:null,captureMs:null,appState:'active'}),
}));
vi.mock('../components/mobile/glass/BackdropCaptureProvider.native',()=>({useBackdropCaptureContext:()=>({coordinator:{updateDependencies(){return 1;}}})}));
vi.mock('../components/mobile/glass/useBackdropInvalidation.native', () => ({useBackdropInvalidation: () => ({contentCommitted() {}})}));
import {OrderedHomeCards} from '../features/home/OrderedHomeCards.native';
import {HomeCardCaptureScope,useHomeCardCaptureScope} from '../features/home/HomeCardCaptureScope.native';
import {homeCardCapturePlan} from '../features/home/homeCardCaptureGraph';
import {createCaptureImageOwner} from '../components/mobile/glass/capturePublication';
import type {CaptureLayer} from '../components/mobile/glass/LiveGlassBackdrop.native';

test('paint order changes retain each live card instance and its input state', async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const mounts: string[] = [];
  const unmounts:string[]=[];
  const refs=new Map<string,object>();
  function Card({card}: {card: {key: string}}) {
    const [value, setValue] = useState(0);
    const identity=useRef({});
    if(refs.has(card.key))expect(identity.current).toBe(refs.get(card.key));else refs.set(card.key,identity.current);
    useEffect(() => {mounts.push(card.key);return()=>{unmounts.push(card.key);};}, []);
    return <><button data-card={card.key} onClick={() => setValue(value + 1)}>{value}</button><div data-scroll={card.key} style={{height:20,overflow:'scroll'}}><div style={{height:400}}>local scroll</div></div></>;
  }
  const element = document.createElement('div'); document.body.append(element);
  const root = createRoot(element);
  const cards = ['store', 'products', 'community', 'profile'].map(key => <Card key={key} card={{key}}/>);
  try {
    await act(async () => root.render(<OrderedHomeCards expandedKey={null} style={{}}>{cards}</OrderedHomeCards>));
    const captureRoots=Array.from(element.querySelectorAll('[data-capture]'));
    const scrollRoots=Array.from(element.querySelectorAll<HTMLElement>('[data-scroll]'));
    scrollRoots.forEach((node,index)=>{node.scrollTop=31+index;});
    await act(async () => element.querySelector<HTMLButtonElement>('[data-card="store"]')!.click());
    await act(async () => root.render(<OrderedHomeCards expandedKey="store" style={{}}>{cards}</OrderedHomeCards>));
    expect(element.querySelector('[data-card="store"]')!.textContent).toBe('1');
    expect(mounts).toHaveLength(4);
    await act(async () => root.render(<OrderedHomeCards expandedKey={null} style={{}}>{cards}</OrderedHomeCards>));
    expect(mounts).toHaveLength(4);
    for(let round=0;round<50;round++){
     for(const expandedKey of ['products','community','profile','store',null]){
      await act(async()=>root.render(<OrderedHomeCards expandedKey={expandedKey} style={{}}>{cards}</OrderedHomeCards>));
      captureRoots.forEach((node,index)=>{
       expect(element.querySelectorAll('[data-capture]')[index]).toBe(node);
       const key=['store','products','community','profile'][index];
       expect(node.parentElement!.style.zIndex).toBe(expandedKey===key?'10':'1');
       expect((node.firstElementChild as HTMLElement).style.top).toBe(`${index*70}px`);
       expect(element.querySelectorAll('[data-scroll]')[index]).toBe(scrollRoots[index]);
       expect(scrollRoots[index].scrollTop).toBe(31+index);
      });
     }
    }
    expect(element.querySelector('[data-card="store"]')!.textContent).toBe('1');
    expect(mounts).toHaveLength(4);expect(unmounts).toHaveLength(0);
  } finally {await act(async () => root.unmount()); element.remove();}
});

test.each(['revision','topology'] as const)('scope rejects late %s without replacing or releasing the displayed loan',async(kind)=>{
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const element=document.createElement('div'),root=createRoot(element);
 let scope!:ReturnType<typeof useHomeCardCaptureScope>;
 function Probe(){scope=useHomeCardCaptureScope();return null;}
 const owner=createCaptureImageOwner(),newImage={dispose:vi.fn()},oldImage={dispose:vi.fn()};
 owner.adopt(newImage);owner.adopt(oldImage);
 const makeLayer=(image:typeof newImage):CaptureLayer=>({id:'home-card-prefix:store',image:image as any,root:element as any,borrow:()=>owner.borrow(image)});
 const closed=homeCardCapturePlan(null,[]),expanded=homeCardCapturePlan('community',[]);
 try{
  await act(async()=>root.render(<HomeCardCaptureScope plan={closed}><Probe/></HomeCardCaptureScope>));
  await act(async()=>{for(const row of closed.updates)scope.registered(row.id,true);});
  if(kind==='topology')await act(async()=>root.render(<HomeCardCaptureScope plan={expanded}><Probe/></HomeCardCaptureScope>));
  const topology=kind==='topology'?1:0;
  await act(async()=>scope.publish('home-card-prefix:store',makeLayer(newImage),{topology,revision:2}));
  expect(scope.input('products').layers[0]?.image).toBe(newImage);
  owner.retire(newImage);
  const late={topology:kind==='topology'?0:topology,revision:kind==='topology'?99:1};
  await act(async()=>scope.publish('home-card-prefix:store',makeLayer(oldImage),late));
  expect(scope.input('products').layers[0]?.image).toBe(newImage);
  owner.retire(oldImage);expect(oldImage.dispose).toHaveBeenCalledTimes(1);
  await act(async()=>scope.publish('home-card-prefix:store',null,late));
  expect(scope.input('products').layers[0]?.image).toBe(newImage);
  expect(newImage.dispose).not.toHaveBeenCalled();
 }finally{await act(async()=>root.unmount());owner.dispose();}
 expect(newImage.dispose).toHaveBeenCalledTimes(1);expect(oldImage.dispose).toHaveBeenCalledTimes(1);
});
