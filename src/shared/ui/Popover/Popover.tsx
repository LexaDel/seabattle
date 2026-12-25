import { usePopoverA11y } from '@/shared/lib';
import clsx from 'clsx';
import { useId, type FC, type ReactNode } from 'react';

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
  const { isOpen, rootRef, triggerRef, panelRef, toggle, handlePanelClick } = usePopoverA11y();
  const panelId = useId();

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
        onClick={toggle}
      >
        {trigger}
      </button>

      {isOpen ? (
        <div
          ref={panelRef}
          id={panelId}
          role="menu"
          tabIndex={-1}
          className={clsx('ui-popover__panel', `ui-popover__panel--${align}`, panelClassName)}
          onClick={handlePanelClick}
        >
          {children}
        </div>
      ) : null}
    </div>
  );
};
