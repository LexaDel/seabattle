import type { FC, MouseEvent, ReactNode, RefObject } from 'react';

import { useTranslation } from '@/shared/i18n';
import { useEscapeKey, useFocusTrap, useLockAppContainer, useModalFocus, useRegisterOpenModal } from '@/shared/lib';
import clsx from 'clsx';
import { useId, useRef } from 'react';
import { createPortal } from 'react-dom';

import './Modal.scss';

export interface ModalProps {
  children: ReactNode;
  className?: string;
  dialogClassName?: string;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  ariaDescribedBy?: string;
  onClose?: () => void;
  closeOnEscape?: boolean;
  closeOnBackdropClick?: boolean;
  showCloseButton?: boolean;
  closeButtonLabel?: string;
  initialFocusRef?: RefObject<HTMLElement | null>;
  instanceId?: string;
}

export const Modal: FC<ModalProps> = ({
  children,
  className,
  dialogClassName,
  ariaLabel,
  ariaLabelledBy,
  ariaDescribedBy,
  onClose,
  closeOnEscape = true,
  closeOnBackdropClick = true,
  showCloseButton = false,
  closeButtonLabel,
  initialFocusRef,
  instanceId,
}) => {
  const t = useTranslation();
  const dialogRef = useRef<HTMLDivElement>(null);
  const generatedInstanceId = useId();
  const modalInstanceId = instanceId ?? generatedInstanceId;

  // Lock app container first so its cleanup removes `inert` before useModalFocus restores focus on unmount.
  useLockAppContainer();
  useModalFocus(dialogRef, initialFocusRef);
  useRegisterOpenModal(modalInstanceId);
  useEscapeKey(onClose, closeOnEscape);
  useFocusTrap(dialogRef);

  const handleBackdropMouseDown = (event: MouseEvent<HTMLDivElement>) => {
    if (closeOnBackdropClick && event.target === event.currentTarget) {
      event.preventDefault();
    }
  };

  const handleBackdropClick = (event: MouseEvent<HTMLDivElement>) => {
    if (closeOnBackdropClick && event.target === event.currentTarget) {
      onClose?.();
    }
  };

  return createPortal(
    <div className={clsx('modal', className)} onMouseDown={handleBackdropMouseDown} onClick={handleBackdropClick}>
      <div
        ref={dialogRef}
        className={clsx('modal__dialog', dialogClassName)}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        tabIndex={-1}
      >
        {showCloseButton && (
          <button
            type="button"
            className="modal__close"
            aria-label={closeButtonLabel ?? t('common.close')}
            onClick={onClose}
          >
            ×
          </button>
        )}
        {children}
      </div>
    </div>,
    document.body,
  );
};
