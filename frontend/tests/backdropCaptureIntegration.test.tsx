// @vitest-environment happy-dom
import React, { act, forwardRef, useLayoutEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const native = vi.hoisted(() => ({ captures: 0, disposed: 0, pending:null as Promise<void>|null }));
beforeEach(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;});

vi.mock('react-native', () => ({
  AppState: { currentState: 'active', addEventListener: () => ({ remove() {} }) },
  PixelRatio: { get: () => 3 },
  StyleSheet: { absoluteFill: {} },
  View: forwardRef<HTMLDivElement, React.PropsWithChildren<{ onLayout?: (event: unknown) => void }>>((props, ref) => {
    React.useImperativeHandle(ref,()=>({measureInWindow:(done:Function)=>done(0,0,402,874)}) as unknown as HTMLDivElement);
    React.useEffect(() => {
      props.onLayout?.({ nativeEvent: { layout: { width: 402, height: 874 } } });
    }, []);
    return <div ref={ref}>{props.children}</div>;
  }),
  useWindowDimensions: () => ({ width: 402, height: 874 }),
}));

vi.mock('@shopify/react-native-skia', () => ({
  makeImageFromView: async () => {
    native.captures += 1;
    if(native.pending)await native.pending;
    return { width: () => 1206, height: () => 2622, dispose: () => { native.disposed += 1; } };
  },
}));

import { createBackdropCaptureCoordinator } from '../components/mobile/glass/backdropCaptureCoordinator';
import { BackdropCaptureProvider, renderBackdropScreen } from '../components/mobile/glass/BackdropCaptureProvider.native';
import { LiveGlassBackdrop, useLiveGlassBackdrop } from '../components/mobile/glass/LiveGlassBackdrop.native';
import { useBackdropInvalidation } from '../components/mobile/glass/useBackdropInvalidation.native';

const homeIds = [
  'page-atmosphere',
  'home-content-prefix',
  'home-card-prefix:store',
  'home-card-prefix:products',
  'home-card-prefix:community',
  'home-card-prefix:profile',
  'home-control:store',
  'home-control:products',
  'home-control:community',
  'home-control:profile',
  'home-footer-prefix',
] as const;

function schedulerHarness() {
  let nextId = 1;
  let now = 0;
  const frames = new Map<number, (time: number) => void>();
  const scheduler = {
    requestFrame(callback: (time: number) => void) {
      const id = nextId++;
      frames.set(id, callback);
      return id;
    },
    cancelFrame(id: number) { frames.delete(id); },
    now: () => now,
    pending: () => frames.size,
    async runNext() {
      const entry = frames.entries().next().value as [number, (time: number) => void] | undefined;
      if (!entry) throw new Error('no scheduled frame');
      frames.delete(entry[0]);
      now += 34;
      entry[1](now);
      for (let index = 0; index < 30; index += 1) await Promise.resolve();
    },
  };
  const coordinator = createBackdropCaptureCoordinator<any>({ ...scheduler, onError: error => { throw error; } });
  return { scheduler, coordinator };
}

function BackdropChain({ index = 0 }: { index?: number }) {
  const id = homeIds[index];
  if (!id) return <span>foreground</span>;
  return (
    <LiveGlassBackdrop captureId={id} underlay={<span>{`underlay:${id}`}</span>}>
      <BackdropChain index={index + 1} />
    </LiveGlassBackdrop>
  );
}

afterEach(() => {
  document.body.innerHTML = '';
  native.captures = 0;
  native.disposed = 0;
  native.pending=null;
});

test('a discarded capture cannot publish live diagnostic state before generation fencing',async()=>{
 const {scheduler,coordinator}=schedulerHarness();let complete!:()=>void;
 native.pending=new Promise<void>(resolve=>{complete=resolve});
 function Probe(){return <output>{useLiveGlassBackdrop().status}</output>;}
 const host=document.createElement('div');document.body.append(host);const root=createRoot(host);
 try{
  await act(async()=>root.render(<BackdropCaptureProvider coordinator={coordinator}><LiveGlassBackdrop captureId="pending" underlay={<span>prefix</span>}><Probe/></LiveGlassBackdrop></BackdropCaptureProvider>));
  await act(async()=>{await scheduler.runNext();coordinator.setActive(false);complete();await coordinator.whenIdle();});
  expect(host.querySelector('output')?.textContent).toBe('waiting');
  expect(native.disposed).toBe(1);
 }finally{await act(async()=>root.unmount());}
});

test('retained native stack screens independently own identical page capture IDs',async()=>{
 vi.stubGlobal('requestAnimationFrame',vi.fn(()=>1));
 vi.stubGlobal('cancelAnimationFrame',vi.fn());
 const host=document.createElement('div');document.body.append(host);const root=createRoot(host);
 try {
  await act(async()=>root.render(<>{renderBackdropScreen({children:<BackdropChain/>})}{renderBackdropScreen({children:<BackdropChain/>})}</>));
  expect(host.textContent).toContain('foreground');
  expect(host.querySelectorAll('span').length).toBe(24);
 }finally{await act(async()=>root.unmount());vi.unstubAllGlobals();}
});

test('eleven mounted backdrops share one coordinator and schedule no idle frame after settling', async () => {
  const { scheduler, coordinator } = schedulerHarness();
  const started: string[] = [];
  coordinator.subscribe(event => {
    if (event.type === 'capture-started' && event.id) started.push(event.id);
  });
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);

  await act(async () => {
    root.render(<BackdropCaptureProvider coordinator={coordinator}><BackdropChain /></BackdropCaptureProvider>);
  });
  expect(scheduler.pending()).toBe(1);
  await act(async () => scheduler.runNext());

  expect(started).toEqual(homeIds);
  expect(new Set(started).size).toBe(11);
  expect(scheduler.pending()).toBe(0);
  await act(async () => root.unmount());
  expect(native.disposed).toBe(11);
});

test('a committed text update invalidates its node without requiring onLayout', async () => {
  const { scheduler, coordinator } = schedulerHarness();
  let update!: (text: string) => void;
  function Committer({ text }: { text: string }) {
    const invalidation = useBackdropInvalidation('content');
    useLayoutEffect(() => invalidation.contentCommitted(), [invalidation, text]);
    return null;
  }
  function Fixture() {
    const [text, setText] = useState('before');
    update = setText;
    return <BackdropCaptureProvider coordinator={coordinator}>
      <LiveGlassBackdrop captureId="content" underlay={<span>{text}</span>}><span>foreground</span></LiveGlassBackdrop>
      <Committer text={text} />
    </BackdropCaptureProvider>;
  }
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => root.render(<Fixture />));
  await act(async () => scheduler.runNext());
  const before = native.captures;

  await act(async () => update('after'));
  expect(scheduler.pending()).toBe(1);
  await act(async () => scheduler.runNext());

  expect(native.captures).toBe(before + 1);
  expect(scheduler.pending()).toBe(0);
  await act(async () => root.unmount());
});

test('publishing a captured image does not invalidate its own capture node again', async () => {
  const { scheduler, coordinator } = schedulerHarness();
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(<BackdropCaptureProvider coordinator={coordinator}>
      <LiveGlassBackdrop captureId="single" underlay={<span>prefix</span>}><span>current optics</span></LiveGlassBackdrop>
    </BackdropCaptureProvider>);
  });
  await act(async () => scheduler.runNext());

  expect(native.captures).toBe(1);
  expect(scheduler.pending()).toBe(0);
  await act(async () => root.unmount());
});
