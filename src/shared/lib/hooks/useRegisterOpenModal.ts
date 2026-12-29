import { useEffect } from 'react';

import { openModalRegistry } from './openModalRegistry';

export function useRegisterOpenModal(id: string, enabled: boolean = true): void {
  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    return openModalRegistry.register(id);
  }, [id, enabled]);
}
