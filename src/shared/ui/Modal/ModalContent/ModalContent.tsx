import type { FC, HTMLAttributes, ReactNode } from 'react';

import clsx from 'clsx';

import './ModalContent.scss';

export interface ModalContentProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
}

export const ModalContent: FC<ModalContentProps> = ({ children, className, ...props }) => (
  <div {...props} className={clsx('ui-modal-content', className)}>
    {children}
  </div>
);
