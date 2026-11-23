import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type PropsWithChildren, type ReactNode } from 'react';
import { StyleSheet, View, type LayoutChangeEvent, type ViewStyle } from 'react-native';
import type { SkImage } from '@shopify/react-native-skia';
import {captureNativeViewImage} from '../sourceRouteSnapshot.native';

import { useBackdropCaptureContext } from './BackdropCaptureProvider.native';
import {createCaptureImageOwner,createPublicationFence,type PublicationKey} from './capturePublication';
import {createSceneCommitGroup,type SceneCommitGroup} from './sceneCommitGroup';

export type CaptureImageLoan={release():void;borrow():CaptureImageLoan};
export type CaptureLayer = { id: string; image: SkImage; root: View;borrow?:()=>CaptureImageLoan;release?:()=>void };
export type LiveBackdropContext = {
  image: SkImage | null;
  root: View | null;
  layers: CaptureLayer[];
  nodeIds: string[];
  captureRevision: number;
  revision: number;
  status: 'waiting' | 'live' | 'error' | 'paused';
  error: string | null;
  lastFrameAt: number | null;
  captureMs: number | null;
  appState: string;
  sceneCommits?:SceneCommitGroup;
};

const Context = createContext<LiveBackdropContext>({
  image: null,
  root: null,
  layers: [],
  nodeIds: [],
  captureRevision: 0,
  revision: 0,
  status: 'waiting',
  error: null,
  lastFrameAt: null,
  captureMs: null,
  appState: 'unknown',
});

export const useLiveGlassBackdrop = () => useContext(Context);
export function LiveGlassBackdropInputProvider({value,children}:PropsWithChildren<{value:LiveBackdropContext}>){return <Context.Provider value={value}>{children}</Context.Provider>;}

type LiveGlassBackdropProps = PropsWithChildren<{
  captureId: string;
  underlay: ReactNode;
  mode?: 'absolute' | 'flow';
  interactiveUnderlay?: boolean;
  captureStyle?: ViewStyle;
  additionalDependencies?: readonly string[];
  input?:LiveBackdropContext;
  topologyVersion?:number;
  dependenciesManagedExternally?:boolean;
  onCaptured?:(layer:CaptureLayer|null,key:PublicationKey)=>void;
  onRegistrationChange?:(registered:boolean)=>void;
  commitAware?:boolean;
}>;

export function LiveGlassBackdrop({
  captureId,
  underlay,
  children,
  mode = 'absolute',
  interactiveUnderlay = false,
  captureStyle,
  additionalDependencies = [],
  input,
  topologyVersion=0,
  dependenciesManagedExternally=false,
  onCaptured,
  onRegistrationChange,
  commitAware,
}: LiveGlassBackdropProps) {
  const inherited = useContext(Context),parent=input?{...input,sceneCommits:inherited.sceneCommits??input.sceneCommits}:inherited;
  const { coordinator, appState } = useBackdropCaptureContext();
  const appStateRef=useRef(appState);appStateRef.current=appState;
  const root = useRef<View>(null);
  const layout = useRef({ width: 0, height: 0 });
  const registered = useRef(false);
  const aware=commitAware??!!parent.sceneCommits;
  const latest=useRef({onCaptured,onRegistrationChange,topologyVersion,dependenciesManagedExternally});latest.current={onCaptured,onRegistrationChange,topologyVersion,dependenciesManagedExternally};
  const owner=useMemo(()=>createCaptureImageOwner<SkImage>(),[captureId,coordinator]);
  const fence=useMemo(()=>createPublicationFence(),[captureId,coordinator]);
  const sceneCommits=useMemo(()=>createSceneCommitGroup(()=>{if(registered.current)coordinator.invalidate(captureId,'content');}),[captureId,coordinator]);
  const [layer,setLayer]=useState<CaptureLayer|null>(null),[publicationKey,setPublicationKey]=useState<PublicationKey|null>(null);
  const [image, setImage] = useState<SkImage | null>(null);
  const [captureRevision, setCaptureRevision] = useState(0);
  const [diagnostic, setDiagnostic] = useState<Pick<LiveBackdropContext, 'status' | 'error' | 'lastFrameAt' | 'captureMs'>>({
    status: 'waiting',
    error: null,
    lastFrameAt: null,
    captureMs: null,
  });
  const dependencies = useMemo(
    () => [...new Set([...parent.nodeIds, ...additionalDependencies])],
    [additionalDependencies, parent.nodeIds],
  );
  const dependencyKey = dependencies.join('\u0000');
  const dependencyRef=useRef(dependencies);dependencyRef.current=dependencies;
  const parentRef=useRef(parent);parentRef.current=parent;
  const previousDependencies=useRef(dependencyKey);
  useEffect(()=>()=>layer?.release?.(),[layer]);
  useLayoutEffect(()=>{if(aware&&publicationKey?.topology===topologyVersion)fence.commit(publicationKey);},[aware,fence,publicationKey,topologyVersion]);
  useLayoutEffect(()=>{fence.cancel();},[fence,topologyVersion]);

  useLayoutEffect(() => {
    let alive = true;
    let lastDiagnostic: Pick<LiveBackdropContext, 'status' | 'error' | 'lastFrameAt' | 'captureMs'> = {
      status: 'waiting', error: null, lastFrameAt: null, captureMs: null,
    };
    setImage(null);
    registered.current = true;
    const unregister = coordinator.register({
      id: captureId,
      dependencies:dependencyRef.current,
      capture: async () => {
        if(aware)await sceneCommits.wait();
        if(aware&&parentRef.current.nodeIds.some((id,index)=>parentRef.current.layers[index]?.id!==id))return null;
        if (!root.current || layout.current.width <= 0 || layout.current.height <= 0) return null;
        const started = performance.now();
        try {
          const next = await captureNativeViewImage(root);
          const captureMs = performance.now() - started;
          if (!next) return null; // The retained view may have detached before the capture frame.
          if(!alive){next.dispose();return null;}
          if (next.width() <= 0 || next.height() <= 0) {
            next.dispose();
            throw new Error('Native prefix capture returned empty image');
          }
          lastDiagnostic = { status: 'live', error: null, lastFrameAt: Date.now(), captureMs };
          owner.adopt(next);
          return next;
        } catch (error) {
          lastDiagnostic = { status: 'error', error: String(error), lastFrameAt: null, captureMs: null };
          throw error;
        }
      },
      publish: (next, revision) => {
        if (!alive) return;
        const key={topology:latest.current.topologyVersion,revision};
        const lease=next?owner.borrow(next):null;
        const publishedLayer=next&&root.current?{id:captureId,image:next,root:root.current,...(lease?{borrow:()=>lease.borrow(),release:()=>lease.release()}:{})}:null;
        setLayer(publishedLayer);setPublicationKey(next?key:null);
        latest.current.onCaptured?.(publishedLayer,key);
        setImage(next);
        setCaptureRevision(revision);
        setDiagnostic(appStateRef.current==='active'?lastDiagnostic:{...lastDiagnostic,status:'paused'});
        if(next&&aware)return fence.wait(key);
      },
      retire:(image:SkImage)=>owner.retire(image),
    });
    latest.current.onRegistrationChange?.(true);
    if (layout.current.width > 0 && layout.current.height > 0) coordinator.invalidate(captureId, 'layout');
    return () => {
      alive = false;
      registered.current = false;
      fence.cancel();sceneCommits.cancel();
      latest.current.onRegistrationChange?.(false);
      unregister();
      owner.dispose();
    };
  }, [captureId, coordinator]);
  useLayoutEffect(()=>{
    if(previousDependencies.current===dependencyKey)return;
    previousDependencies.current=dependencyKey;
    if(registered.current&&!latest.current.dependenciesManagedExternally)coordinator.updateDependencies([{id:captureId,dependencies:dependencyRef.current}]);
  },[captureId,coordinator,dependencyKey]);

  useLayoutEffect(() => {
    if (appState !== 'active') {sceneCommits.cancel();fence.cancel();setDiagnostic(current => ({ ...current, status: 'paused' }));}
  }, [appState,sceneCommits,fence]);

  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    const changed = width !== layout.current.width || height !== layout.current.height;
    layout.current = { width, height };
    if (changed && width > 0 && height > 0 && registered.current) coordinator.invalidate(captureId, 'layout');
  };

  const context = useMemo<LiveBackdropContext>(() => ({
    image,
    root: root.current,
    captureRevision,
    revision: captureRevision,
    ...diagnostic,
    appState,
    nodeIds: [...parent.nodeIds, captureId],
    layers: [...parent.layers, ...(layer?[layer]:[])],
    sceneCommits:parent.sceneCommits,
  }), [appState, captureId, captureRevision, diagnostic, image, layer, parent.layers, parent.nodeIds,parent.sceneCommits]);

  return <>
    <View
      ref={root}
      collapsable={false}
      pointerEvents={mode === 'flow' || interactiveUnderlay ? 'box-none' : 'none'}
      accessibilityElementsHidden={mode === 'absolute' && !interactiveUnderlay}
      style={[mode === 'absolute' ? StyleSheet.absoluteFill : undefined, captureStyle]}
      onLayout={onLayout}
    >
      <Context.Provider value={aware?{...parent,sceneCommits}:parent}>{underlay}</Context.Provider>
    </View>
    <Context.Provider value={context}>{children}</Context.Provider>
  </>;
}
