import clsx from 'clsx';
import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react';

import { FormField } from '../FormField';

import './Input.scss';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: ReactNode;
  error?: ReactNode;
  hint?: ReactNode;
  valid?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, hint, id, valid = false, ...props }, ref) => {
    const generatedId = useId();
    const controlId = id ?? generatedId;
    const hintId = hint && !error ? `${controlId}-hint` : undefined;
    const errorId = error ? `${controlId}-error` : undefined;
    const describedBy = [props['aria-describedby'], errorId ?? hintId].filter(Boolean).join(' ') || undefined;

    const input = (
      <input
        ref={ref}
        id={controlId}
        {...props}
        aria-describedby={describedBy}
        aria-invalid={error ? true : props['aria-invalid']}
        className={clsx('ui-input', error && 'ui-input--error', !error && valid && 'ui-input--valid', className)}
      />
    );

    return (
      <FormField label={label} hint={hint} error={error} htmlFor={controlId} hintId={hintId} errorId={errorId}>
        {input}
      </FormField>
    );
  },
);

Input.displayName = 'Input';
