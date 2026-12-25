import { useEffect } from 'react';

const DEFAULT_CONTAINER_ID = 'container';
let openModalCount = 0;

export function useLockAppContainer(containerId: string = DEFAULT_CONTAINER_ID, enabled: boolean = true): void {
  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    const root = document.getElementById(containerId);

    if (root === null) {
      return undefined;
    }

    openModalCount += 1;

    if (openModalCount === 1) {
      root.inert = true;
    }

    return () => {
      openModalCount -= 1;

      if (openModalCount <= 0) {
        root.inert = false;
        openModalCount = 0;
      }
    };
  }, [containerId, enabled]);
}
