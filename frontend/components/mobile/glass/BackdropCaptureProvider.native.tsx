import { createContext, useContext, useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { AppState, PixelRatio, useWindowDimensions } from 'react-native';
import type { SkImage } from '@shopify/react-native-skia';

import { createBackdropCaptureCoordinator, type BackdropCaptureCoordinator } from './backdropCaptureCoordinator';

type BackdropCaptureContextValue = { coordinator: BackdropCaptureCoordinator<SkImage>; appState: string };
const BackdropCaptureContext = createContext<BackdropCaptureContextValue | null>(null);

export function useBackdropCaptureContext() {
  const value = useContext(BackdropCaptureContext);
  if (!value) throw new Error('BackdropCaptureProvider is required for native glass capture');
  return value;
}

export function BackdropCaptureProvider({ children, coordinator: injectedCoordinator }: PropsWithChildren<{ coordinator?: BackdropCaptureCoordinator<SkImage> }>) {
  const coordinatorRef = useRef<BackdropCaptureCoordinator<SkImage> | null>(null);
  if (!coordinatorRef.current) {
    coordinatorRef.current = injectedCoordinator ?? createBackdropCaptureCoordinator<SkImage>({
      requestFrame: callback => requestAnimationFrame(callback),
      cancelFrame: handle => cancelAnimationFrame(handle),
      now: () => performance.now(),
      onError: error => console.error('Native backdrop capture failed', error),
    });
  }
  const coordinator = coordinatorRef.current;
  const window = useWindowDimensions();
  const viewportRef = useRef(`${window.width}:${window.height}:${PixelRatio.get()}`);
  const [appState, setAppState] = useState(AppState.currentState);

  useEffect(() => {
    const next = `${window.width}:${window.height}:${PixelRatio.get()}`;
    if (next !== viewportRef.current) {
      viewportRef.current = next;
      coordinator.updateGeneration('viewport');
    }
  }, [coordinator, window.height, window.width]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', next => {
      setAppState(next);
      coordinator.updateGeneration('app-state');
    });
    return () => subscription.remove();
  }, [coordinator]);

  useEffect(() => () => coordinator.dispose(), [coordinator]);

  return <BackdropCaptureContext.Provider value={{ coordinator, appState }}>{children}</BackdropCaptureContext.Provider>;
}
