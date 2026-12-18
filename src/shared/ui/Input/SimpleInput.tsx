import clsx from 'clsx';
import { forwardRef, type InputHTMLAttributes } from 'react';

export interface SimpleInputProps extends InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
  valid?: boolean;
}

export const SimpleInput = forwardRef<HTMLInputElement, SimpleInputProps>(
  ({ className, error = false, valid = false, 'aria-invalid': ariaInvalid, ...props }, ref) => (
    <input
      ref={ref}
      {...props}
      aria-invalid={error ? true : ariaInvalid}
      className={clsx('ui-input', error && 'ui-input--error', !error && valid && 'ui-input--valid', className)}
    />
  ),
);

SimpleInput.displayName = 'SimpleInput';
