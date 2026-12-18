import clsx from 'clsx';
import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react';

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

    if (label === undefined && error === undefined && hint === undefined) {
      return input;
    }

    const control = (
      <>
        {label !== undefined && <span className="ui-field-label">{label}</span>}
        {input}
        {hint !== undefined && <p className="ui-field-hint">{hint}</p>}
        {error !== undefined && (
          <p className="ui-field-error" role="alert">
            {error}
          </p>
        )}
      </>
    );

    if (label !== undefined) {
      return (
        <label className="ui-field" htmlFor={id}>
          {control}
        </label>
      );
    }

    return <div className="ui-field">{control}</div>;
  },
);

Input.displayName = 'Input';
