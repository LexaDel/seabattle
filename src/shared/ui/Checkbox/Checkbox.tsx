import clsx from 'clsx';
import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react';

import { Typography } from '../Typography';

import './Checkbox.scss';

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: ReactNode;
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(({ className, label, disabled, ...props }, ref) => (
  <label className={clsx('ui-checkbox', disabled && 'ui-checkbox--disabled', className)}>
    <input ref={ref} {...props} type="checkbox" className="ui-checkbox__input" disabled={disabled} />
    <span className="ui-checkbox__box" aria-hidden="true">
      <svg viewBox="0 0 12 12" focusable="false">
        <path d="M2 6l3 3 5-6" />
      </svg>
    </span>
    {label !== undefined && (
      <Typography as="span" variant="small" weight="regular" color="inherit">
        {label}
      </Typography>
    )}
  </label>
));

Checkbox.displayName = 'Checkbox';
