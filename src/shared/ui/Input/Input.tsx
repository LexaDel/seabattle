import type { InputHTMLAttributes, ReactNode } from 'react';

import { forwardRef, useId } from 'react';

import type { InputVariant } from './SimpleInput';

import { FormField } from '../FormField';
import { SimpleInput } from './SimpleInput';

import './Input.scss';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: ReactNode;
  error?: ReactNode;
  hint?: ReactNode;
  valid?: boolean;
  icon?: ReactNode;
  variant?: InputVariant;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, hint, id, valid = false, icon, ...props }, ref) => {
    const generatedId = useId();
    const controlId = id ?? generatedId;
    const hintId = hint && !error ? `${controlId}-hint` : undefined;
    const errorId = error ? `${controlId}-error` : undefined;
    const describedBy = [props['aria-describedby'], errorId ?? hintId].filter(Boolean).join(' ') || undefined;

    return (
      <FormField label={label} hint={hint} error={error} htmlFor={controlId} hintId={hintId} errorId={errorId}>
        {icon === undefined ? (
          <SimpleInput
            ref={ref}
            id={controlId}
            {...props}
            aria-describedby={describedBy}
            className={className}
            error={Boolean(error)}
            valid={valid}
          />
        ) : (
          <div className="ui-input-wrap ui-input-wrap--icon">
            <span className="ui-input-wrap__icon" aria-hidden="true">
              {icon}
            </span>
            <SimpleInput
              ref={ref}
              id={controlId}
              {...props}
              aria-describedby={describedBy}
              className={className}
              error={Boolean(error)}
              valid={valid}
            />
          </div>
        )}
      </FormField>
    );
  },
);

Input.displayName = 'Input';
