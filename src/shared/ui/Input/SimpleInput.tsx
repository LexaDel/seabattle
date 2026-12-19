import clsx from 'clsx';
import { forwardRef, type InputHTMLAttributes } from 'react';

export type InputVariant = 'default' | 'code';

export interface SimpleInputProps extends InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
  valid?: boolean;
  variant?: InputVariant;
}

export const SimpleInput = forwardRef<HTMLInputElement, SimpleInputProps>(
  ({ className, error = false, valid = false, variant = 'default', 'aria-invalid': ariaInvalid, ...props }, ref) => (
    <input
      ref={ref}
      {...props}
      aria-invalid={error ? true : ariaInvalid}
      className={clsx(
        'ui-input',
        variant !== 'default' && `ui-input--${variant}`,
        error && 'ui-input--error',
        !error && valid && 'ui-input--valid',
        className,
      )}
    />
  ),
);

SimpleInput.displayName = 'SimpleInput';
