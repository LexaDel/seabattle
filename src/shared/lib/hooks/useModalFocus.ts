import type { RefObject } from 'react';

import { useEffect, useRef } from 'react';

export function useModalFocus<T extends HTMLElement = HTMLElement>(
  dialogRef: RefObject<T | null>,
  initialFocusRef?: RefObject<HTMLElement | null>,
): void {
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const activeElement = document.activeElement;

    previouslyFocusedRef.current = activeElement instanceof HTMLElement ? activeElement : null;

    const target = initialFocusRef?.current ?? dialogRef.current;
    target?.focus();
  }, [dialogRef, initialFocusRef]);

  useEffect(() => {
    return () => {
      const previouslyFocused = previouslyFocusedRef.current;

      if (previouslyFocused !== null && previouslyFocused.isConnected) {
        previouslyFocused.focus();
      }
    };
  }, []);
}
