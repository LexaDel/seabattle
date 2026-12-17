import type { FC, ReactNode } from 'react';
import { Button } from '@/shared/ui/Button';

import { useEffect, useRef } from 'react';

import './AuthModal.scss';

interface AuthModalProps {
  children: ReactNode;
  label: string;
  onClose: () => void;
}

export const AuthModal: FC<AuthModalProps> = ({ children, label, onClose }) => {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeButtonRef.current?.focus();
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  return (
    <div className="auth-modal-backdrop">
      <section className="auth-modal" role="dialog" aria-modal="true" aria-label={label}>
        <Button ref={closeButtonRef} className="auth-modal-close" aria-label="Закрыть" onClick={onClose}>
          ×
        </Button>
        {children}
      </section>
    </div>
  );
};
