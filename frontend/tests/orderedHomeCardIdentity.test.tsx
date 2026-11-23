// @vitest-environment happy-dom
import React, {act, useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {expect, test, vi} from 'vitest';

vi.mock('react-native', () => ({View: ({children}: React.PropsWithChildren) => <div>{children}</div>}));
vi.mock('../components/mobile/glass/LiveGlassBackdrop.native', () => ({
 LiveGlassBackdrop: ({underlay, children}: {underlay: React.ReactNode; children: React.ReactNode}) => <>{underlay}{children}</>,
 useLiveGlassBackdrop:()=>({image:null,root:null,layers:[],nodeIds:[],captureRevision:0,revision:0,status:'waiting',error:null,lastFrameAt:null,captureMs:null,appState:'active'}),
}));
vi.mock('../components/mobile/glass/BackdropCaptureProvider.native',()=>({useBackdropCaptureContext:()=>({coordinator:{updateDependencies(){return 1;}}})}));
vi.mock('../components/mobile/glass/useBackdropInvalidation.native', () => ({useBackdropInvalidation: () => ({contentCommitted() {}})}));
import {OrderedHomeCards} from '../features/home/OrderedHomeCards.native';

test('paint order changes retain each live card instance and its input state', async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const mounts: string[] = [];
  const unmounts:string[]=[];
  function Card({card}: {card: {key: string}}) {
    const [value, setValue] = useState(0);
    useEffect(() => {mounts.push(card.key);return()=>{unmounts.push(card.key);};}, []);
    return <button data-card={card.key} onClick={() => setValue(value + 1)}>{value}</button>;
  }
  const element = document.createElement('div'); document.body.append(element);
  const root = createRoot(element);
  const cards = ['store', 'products', 'community', 'profile'].map(key => <Card key={key} card={{key}}/>);
  try {
    await act(async () => root.render(<OrderedHomeCards expandedKey={null} style={{}}>{cards}</OrderedHomeCards>));
    await act(async () => element.querySelector<HTMLButtonElement>('[data-card="store"]')!.click());
    await act(async () => root.render(<OrderedHomeCards expandedKey="store" style={{}}>{cards}</OrderedHomeCards>));
    expect(element.querySelector('[data-card="store"]')!.textContent).toBe('1');
    expect(mounts).toHaveLength(4);
    await act(async () => root.render(<OrderedHomeCards expandedKey={null} style={{}}>{cards}</OrderedHomeCards>));
    expect(mounts).toHaveLength(4);
    for(let round=0;round<50;round++){
     for(const expandedKey of ['products','community','profile','store',null])await act(async()=>root.render(<OrderedHomeCards expandedKey={expandedKey} style={{}}>{cards}</OrderedHomeCards>));
    }
    expect(element.querySelector('[data-card="store"]')!.textContent).toBe('1');
    expect(mounts).toHaveLength(4);expect(unmounts).toHaveLength(0);
  } finally {await act(async () => root.unmount()); element.remove();}
});
