import type { FC, Ref } from 'react';

import clsx from 'clsx';

import type { ButtonProps } from '../../Button';

import { Button } from '../../Button';

import './ModalActions.scss';

export interface ModalActionItem {
  label: string;
  onClick?: () => void;
  type?: 'button' | 'submit' | 'reset';
  variant?: ButtonProps['variant'];
  disabled?: boolean;
  ariaDisabled?: boolean;
  busy?: boolean;
  className?: string;
  ref?: Ref<HTMLButtonElement>;
}

export interface ModalActionsProps {
  primaryAction: ModalActionItem;
  secondaryAction?: ModalActionItem;
  align?: 'start' | 'center' | 'end' | 'between' | 'stretch';
  stackOnMobile?: boolean;
  className?: string;
}

export const ModalActions: FC<ModalActionsProps> = ({
  primaryAction,
  secondaryAction,
  align = 'end',
  stackOnMobile = false,
  className,
}) => {
  const isPrimaryAriaDisabled = primaryAction.ariaDisabled === true;
  const isSecondaryAriaDisabled = secondaryAction?.ariaDisabled === true;

  return (
    <div
      className={clsx(
        'ui-modal-actions',
        `ui-modal-actions--${align}`,
        stackOnMobile && 'ui-modal-actions--stack-mobile',
        className,
      )}
    >
      {secondaryAction !== undefined && (
        <Button
          ref={secondaryAction.ref}
          type={secondaryAction.type ?? 'button'}
          variant={secondaryAction.variant ?? 'secondary'}
          disabled={secondaryAction.disabled}
          aria-disabled={isSecondaryAriaDisabled || undefined}
          aria-busy={secondaryAction.busy || undefined}
          className={clsx(
            'ui-modal-actions__button',
            isSecondaryAriaDisabled && 'ui-modal-actions__button--aria-disabled',
            secondaryAction.className,
          )}
          onClick={secondaryAction.onClick}
        >
          {secondaryAction.label}
        </Button>
      )}
      <Button
        ref={primaryAction.ref}
        type={primaryAction.type ?? 'button'}
        variant={primaryAction.variant ?? 'primary'}
        disabled={primaryAction.disabled}
        aria-disabled={isPrimaryAriaDisabled || undefined}
        aria-busy={primaryAction.busy || undefined}
        className={clsx(
          'ui-modal-actions__button',
          isPrimaryAriaDisabled && 'ui-modal-actions__button--aria-disabled',
          primaryAction.className,
        )}
        onClick={primaryAction.onClick}
      >
        {primaryAction.label}
      </Button>
    </div>
  );
};
