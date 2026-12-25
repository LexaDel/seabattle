import { useCallback, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type RefObject } from 'react';

import { useFocusTrap } from './useFocusTrap';

interface UsePopoverA11yResult {
  isOpen: boolean;
  rootRef: RefObject<HTMLDivElement | null>;
  triggerRef: RefObject<HTMLButtonElement | null>;
  panelRef: RefObject<HTMLDivElement | null>;
  close: () => void;
  toggle: () => void;
  handlePanelClick: (event: ReactMouseEvent<HTMLDivElement>) => void;
}

export function usePopoverA11y(): UsePopoverA11yResult {
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const wasOpenRef = useRef(false);
  const restoreFocusRef = useRef(true);

  useFocusTrap(panelRef, isOpen);

  const close = useCallback(() => {
    restoreFocusRef.current = true;
    setIsOpen(false);
  }, []);

  const toggle = useCallback(() => {
    setIsOpen((prev) => !prev);
  }, []);

  useEffect(() => {
    if (wasOpenRef.current && !isOpen && restoreFocusRef.current) {
      triggerRef.current?.focus();
    }

    if (!isOpen) {
      restoreFocusRef.current = true;
    }

    wasOpenRef.current = isOpen;
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const firstFocusable = panelRef.current?.querySelector<HTMLElement>(
      '[role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"], button, [href], [tabindex]:not([tabindex="-1"])',
    );

    (firstFocusable ?? panelRef.current)?.focus();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target;

      if (!(target instanceof Node)) {
        return;
      }

      if (rootRef.current?.contains(target)) {
        return;
      }

      restoreFocusRef.current = false;
      setIsOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return;
      }

      event.preventDefault();
      restoreFocusRef.current = true;
      setIsOpen(false);
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handlePanelClick = useCallback((event: ReactMouseEvent<HTMLDivElement>) => {
    const target = event.target;

    if (!(target instanceof HTMLElement)) {
      return;
    }

    if (target.closest('[role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"]')) {
      restoreFocusRef.current = true;
      setIsOpen(false);
    }
  }, []);

  return {
    isOpen,
    rootRef,
    triggerRef,
    panelRef,
    close,
    toggle,
    handlePanelClick,
  };
}
