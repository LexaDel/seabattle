import { useFocusTrap } from '@/shared/lib/hooks';
import { useEffect } from 'react';

export const useMobileMenuEffects = (
  isOpen: boolean,
  onClose: () => void,
  panelRef: { current: HTMLDivElement | null },
) => {
  useFocusTrap(panelRef, isOpen);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    panelRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose, panelRef]);
};
