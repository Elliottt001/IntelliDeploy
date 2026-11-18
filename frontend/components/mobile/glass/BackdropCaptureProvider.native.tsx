import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type PropsWithChildren } from 'react';
import { AppState, PixelRatio, useWindowDimensions } from 'react-native';
import type { SkImage } from '@shopify/react-native-skia';

import { createBackdropCaptureCoordinator, type BackdropCaptureCoordinator } from './backdropCaptureCoordinator';

type BackdropCaptureContextValue = { coordinator: BackdropCaptureCoordinator<SkImage>; appState: string };
const BackdropCaptureContext = createContext<BackdropCaptureContextValue | null>(null);

// Native Stack retains old screens. Local names must resolve within each page.
type ScreenNavigation = {isFocused():boolean;addListener(event:'focus'|'blur',callback:()=>void):()=>void};
function ScreenCaptureProvider({children,navigation}:PropsWithChildren<{navigation?:ScreenNavigation}>){
  const [focused,setFocused]=useState(()=>navigation?.isFocused()??true);
  useEffect(()=>{
    if(!navigation)return;
    const focus=navigation.addListener('focus',()=>setFocused(true));
    const blur=navigation.addListener('blur',()=>setFocused(false));
    return()=>{focus();blur();};
  },[navigation]);
  return <BackdropCaptureProvider active={focused}>{children}</BackdropCaptureProvider>;
}
export function renderBackdropScreen(props:PropsWithChildren<{navigation?:ScreenNavigation}>){
  return <ScreenCaptureProvider {...props}/>;
}

export function useBackdropCaptureContext() {
  const value = useContext(BackdropCaptureContext);
  if (!value) throw new Error('BackdropCaptureProvider is required for native glass capture');
  return value;
}

export function BackdropCaptureProvider({ children, coordinator: injectedCoordinator,active=true }: PropsWithChildren<{ coordinator?: BackdropCaptureCoordinator<SkImage>;active?:boolean }>) {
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
  useLayoutEffect(()=>{
    coordinator.setActive(active && appState === 'active');
  },[active,appState,coordinator]);

  useEffect(() => {
    const next = `${window.width}:${window.height}:${PixelRatio.get()}`;
    if (next !== viewportRef.current) {
      viewportRef.current = next;
      coordinator.updateGeneration('viewport');
    }
  }, [coordinator, window.height, window.width]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', next => {
      coordinator.setActive(active && next === 'active');
      setAppState(next);
    });
    return () => subscription.remove();
  }, [active, coordinator]);

  useEffect(() => () => coordinator.dispose(), [coordinator]);

  return <BackdropCaptureContext.Provider value={{ coordinator, appState:active?appState:'inactive' }}>{children}</BackdropCaptureContext.Provider>;
}
