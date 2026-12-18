import clsx from 'clsx';
import { forwardRef, useId, useState, type InputHTMLAttributes, type ReactNode } from 'react';

import { FormField } from '../FormField';
import { EyeIcon } from './EyeIcon';
import { EyeOffIcon } from './EyeOffIcon';

import '../Input/Input.scss';
import './PasswordInput.scss';

export interface PasswordInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: ReactNode;
  error?: ReactNode;
  hint?: ReactNode;
  valid?: boolean;
}

export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(
  ({ className, label, error, hint, id, valid = false, disabled, ...props }, ref) => {
    const [visible, setVisible] = useState(false);
    const generatedId = useId();
    const controlId = id ?? generatedId;
    const hintId = hint && !error ? `${controlId}-hint` : undefined;
    const errorId = error ? `${controlId}-error` : undefined;
    const describedBy = [props['aria-describedby'], errorId ?? hintId].filter(Boolean).join(' ') || undefined;

    const handleToggleVisibility = () => {
      setVisible((value) => !value);
    };

    return (
      <FormField label={label} hint={hint} error={error} htmlFor={controlId} hintId={hintId} errorId={errorId}>
        <div className={clsx('ui-input-wrap', 'ui-input-wrap--password', error && 'ui-input-wrap--error')}>
          <input
            ref={ref}
            id={controlId}
            {...props}
            disabled={disabled}
            type={visible ? 'text' : 'password'}
            aria-describedby={describedBy}
            aria-invalid={error ? true : props['aria-invalid']}
            className={clsx('ui-input', error && 'ui-input--error', !error && valid && 'ui-input--valid', className)}
          />
          <button
            type="button"
            className="ui-input-wrap__toggle"
            onClick={handleToggleVisibility}
            aria-label={visible ? 'Скрыть пароль' : 'Показать пароль'}
            aria-pressed={visible}
            disabled={disabled}
          >
            {visible ? <EyeOffIcon /> : <EyeIcon />}
          </button>
        </div>
      </FormField>
    );
  },
);

PasswordInput.displayName = 'PasswordInput';
