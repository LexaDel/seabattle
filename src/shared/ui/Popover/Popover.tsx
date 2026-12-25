import clsx from 'clsx';
import { useEffect, useId, useRef, useState, type FC, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react';

import './Popover.scss';

export type PopoverAlign = 'start' | 'end';

export interface PopoverProps {
  trigger: ReactNode;
  triggerClassName?: string;
  triggerAriaLabel?: string;
  children: ReactNode;
  align?: PopoverAlign;
  className?: string;
  panelClassName?: string;
}

export const Popover: FC<PopoverProps> = ({
  trigger,
  triggerClassName,
  triggerAriaLabel,
  children,
  align = 'end',
  className,
  panelClassName,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);
  const restoreFocusRef = useRef(true);
  const panelId = useId();

  const close = () => {
    restoreFocusRef.current = true;
    setIsOpen(false);
  };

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

  const handleTriggerClick = () => {
    setIsOpen((prev) => !prev);
  };

  const handlePanelClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    const target = event.target;

    if (!(target instanceof HTMLElement)) {
      return;
    }

    if (target.closest('[role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"]')) {
      close();
    }
  };

  return (
    <div ref={rootRef} className={clsx('ui-popover', className)}>
      <button
        ref={triggerRef}
        type="button"
        className={clsx('ui-popover__trigger', triggerClassName)}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-controls={panelId}
        aria-label={triggerAriaLabel}
        onClick={handleTriggerClick}
      >
        {trigger}
      </button>

      {isOpen ? (
        <div
          id={panelId}
          role="menu"
          className={clsx('ui-popover__panel', `ui-popover__panel--${align}`, panelClassName)}
          onClick={handlePanelClick}
        >
          {children}
        </div>
      ) : null}
    </div>
  );
};
