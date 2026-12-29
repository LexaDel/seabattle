import { useEscapeKey, useFocusTrap, useLockAppContainer, useModalFocus, useRegisterOpenModal } from '@/shared/lib';
import clsx from 'clsx';
import { useEffect, useId, useRef, type FC, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import './BottomSheet.scss';

export interface BottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  className?: string;
  panelClassName?: string;
  ariaLabel?: string;
  closeButtonAriaLabel?: string;
}

export const BottomSheet: FC<BottomSheetProps> = ({
  isOpen,
  onClose,
  title,
  children,
  className,
  panelClassName,
  ariaLabel,
  closeButtonAriaLabel = 'Close',
}) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useModalFocus(panelRef);
  useLockAppContainer(undefined, isOpen);
  useEscapeKey(onClose, isOpen);
  useFocusTrap(panelRef, isOpen);
  useRegisterOpenModal(titleId, isOpen);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  if (!isOpen) {
    return null;
  }

  return createPortal(
    <div className={clsx('ui-bottom-sheet', className)}>
      <div className="ui-bottom-sheet__overlay" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        className={clsx('ui-bottom-sheet__panel', panelClassName)}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
      >
        {title ? (
          <header className="ui-bottom-sheet__header">
            <h2 id={titleId} className="ui-bottom-sheet__title">
              {title}
            </h2>
            <button
              type="button"
              className="ui-bottom-sheet__close"
              aria-label={closeButtonAriaLabel}
              onClick={onClose}
            >
              ×
            </button>
          </header>
        ) : null}
        <div className="ui-bottom-sheet__content">{children}</div>
      </div>
    </div>,
    document.body,
  );
};
