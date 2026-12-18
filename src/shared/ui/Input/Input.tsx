import clsx from 'clsx';
import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react';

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
    const input = (
      <input
        ref={ref}
        id={id}
        {...props}
        className={clsx('ui-input', error && 'ui-input--error', !error && valid && 'ui-input--valid', className)}
      />
    );

    return (
      <FormField label={label} hint={hint} error={error} htmlFor={id}>
        {input}
      </FormField>
    );
  },
);

Input.displayName = 'Input';
