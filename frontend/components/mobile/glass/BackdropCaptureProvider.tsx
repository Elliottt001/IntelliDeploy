import type { PropsWithChildren } from 'react';

export function BackdropCaptureProvider({ children }: PropsWithChildren) {
  return children;
}
export function renderBackdropScreen({children}:PropsWithChildren){
  return <BackdropCaptureProvider>{children}</BackdropCaptureProvider>;
}
