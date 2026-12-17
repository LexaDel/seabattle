import type { RefObject } from 'react';

import { useEffect } from 'react';

interface UseClickOutsideOptions {
  ref: RefObject<HTMLElement | null>;
  isActive: boolean;
  onClose: () => void;
}

export const useClickOutside = ({ ref, isActive, onClose }: UseClickOutsideOptions) => {
  useEffect(() => {
    if (!isActive) {
      return;
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) {
        onClose();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isActive, onClose, ref]);
};
