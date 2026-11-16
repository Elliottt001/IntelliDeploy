import { useMemo } from 'react';
import type { BackdropInvalidationHandle } from './useBackdropInvalidation.native';

export function useBackdropInvalidation(_captureId: string): BackdropInvalidationHandle {
  return useMemo(() => ({ contentCommitted() {}, layoutChanged() {}, begin: () => () => {} }), []);
}
