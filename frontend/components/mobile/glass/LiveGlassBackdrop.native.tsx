import { createContext, useContext, useLayoutEffect, useMemo, useRef, useState, type PropsWithChildren, type ReactNode } from 'react';
import { StyleSheet, View, type LayoutChangeEvent, type ViewStyle } from 'react-native';
import { makeImageFromView, type SkImage } from '@shopify/react-native-skia';

import { useBackdropCaptureContext } from './BackdropCaptureProvider.native';

type CaptureLayer = { id: string; image: SkImage; root: View };
type LiveBackdropContext = {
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

type LiveGlassBackdropProps = PropsWithChildren<{
  captureId: string;
  underlay: ReactNode;
  mode?: 'absolute' | 'flow';
  interactiveUnderlay?: boolean;
  captureStyle?: ViewStyle;
  additionalDependencies?: readonly string[];
}>;

export function LiveGlassBackdrop({
  captureId,
  underlay,
  children,
  mode = 'absolute',
  interactiveUnderlay = false,
  captureStyle,
  additionalDependencies = [],
}: LiveGlassBackdropProps) {
  const parent = useContext(Context);
  const { coordinator, appState } = useBackdropCaptureContext();
  const root = useRef<View>(null);
  const layout = useRef({ width: 0, height: 0 });
  const registered = useRef(false);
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

  useLayoutEffect(() => {
    registered.current = true;
    const unregister = coordinator.register({
      id: captureId,
      dependencies,
      capture: async () => {
        if (!root.current || layout.current.width <= 0 || layout.current.height <= 0) return null;
        const started = performance.now();
        try {
          const next = await makeImageFromView(root);
          const captureMs = performance.now() - started;
          if (!next) throw new Error('Native prefix capture returned null');
          if (next.width() <= 0 || next.height() <= 0) {
            next.dispose();
            throw new Error('Native prefix capture returned empty image');
          }
          setDiagnostic({ status: 'live', error: null, lastFrameAt: Date.now(), captureMs });
          return next;
        } catch (error) {
          setDiagnostic(current => ({ ...current, status: 'error', error: String(error) }));
          throw error;
        }
      },
      publish: (next, revision) => {
        setImage(next);
        setCaptureRevision(revision);
      },
    });
    if (layout.current.width > 0 && layout.current.height > 0) coordinator.invalidate(captureId, 'layout');
    return () => {
      registered.current = false;
      unregister();
    };
  }, [captureId, coordinator, dependencyKey]);

  useLayoutEffect(() => {
    if (appState !== 'active') setDiagnostic(current => ({ ...current, status: 'paused' }));
  }, [appState]);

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
    layers: [...parent.layers, ...(image && root.current ? [{ id: captureId, image, root: root.current }] : [])],
  }), [appState, captureId, captureRevision, diagnostic, image, parent.layers, parent.nodeIds]);

  return <>
    <View
      ref={root}
      collapsable={false}
      pointerEvents={mode === 'flow' || interactiveUnderlay ? 'box-none' : 'none'}
      accessibilityElementsHidden={mode === 'absolute' && !interactiveUnderlay}
      style={[mode === 'absolute' ? StyleSheet.absoluteFill : undefined, captureStyle]}
      onLayout={onLayout}
    >
      {underlay}
    </View>
    <Context.Provider value={context}>{children}</Context.Provider>
  </>;
}
