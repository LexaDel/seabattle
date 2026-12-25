import type { FC, ReactNode } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Modal } from '@/shared/ui';
import { useRef } from 'react';

import './AuthModal.scss';

interface AuthModalProps {
  children: ReactNode;
  label: string;
  onClose: () => void;
}

export const AuthModal: FC<AuthModalProps> = ({ children, label, onClose }) => {
  const t = useTranslation();
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  return (
    <Modal
      className="auth-modal-backdrop"
      dialogClassName="auth-modal"
      ariaLabel={label}
      onClose={onClose}
      showCloseButton
      closeButtonLabel={t('common.close')}
      initialFocusRef={closeButtonRef}
    >
      {children}
    </Modal>
  );
};
