import { useMemo } from 'react';
import { useBackdropCaptureContext } from './BackdropCaptureProvider.native';

export type BackdropInvalidationHandle = {
  contentCommitted(): void;
  layoutChanged(): void;
  begin(reason: 'motion' | 'scroll' | 'gesture'): () => void;
};

export function useBackdropInvalidation(captureId: string): BackdropInvalidationHandle {
  const { coordinator } = useBackdropCaptureContext();
  return useMemo(() => ({
    contentCommitted: () => coordinator.invalidate(captureId, 'content'),
    layoutChanged: () => coordinator.invalidate(captureId, 'layout'),
    begin: reason => coordinator.acquireContinuous(captureId, reason),
  }), [captureId, coordinator]);
}
