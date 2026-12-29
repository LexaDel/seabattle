import { useSyncExternalStore } from 'react';

import { openModalRegistry } from './openModalRegistry';

export function useOpenModalIds(): readonly string[] {
  return useSyncExternalStore(
    openModalRegistry.subscribe,
    openModalRegistry.getSnapshot,
    openModalRegistry.getSnapshot,
  );
}
