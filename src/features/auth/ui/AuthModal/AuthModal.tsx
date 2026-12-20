import type { FC, ReactNode } from 'react';

import { Modal } from '@/shared/ui';
import { useRef } from 'react';

import './AuthModal.scss';

interface AuthModalProps {
  children: ReactNode;
  label: string;
  onClose: () => void;
}

export const AuthModal: FC<AuthModalProps> = ({ children, label, onClose }) => {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  return (
    <Modal
      className="auth-modal-backdrop"
      dialogClassName="auth-modal"
      ariaLabel={label}
      onClose={onClose}
      showCloseButton
      closeButtonLabel="Закрыть"
      initialFocusRef={closeButtonRef}
    >
      {children}
    </Modal>
  );
};
