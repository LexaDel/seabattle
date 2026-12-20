import { useEffect } from 'react';

export function useEscapeKey(onClose: (() => void) | undefined, enabled: boolean = true): void {
  useEffect(() => {
    if (!enabled || onClose === undefined) {
      return undefined;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [enabled, onClose]);
}
