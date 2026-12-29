import clsx from 'clsx';
import { forwardRef, useState, type ButtonHTMLAttributes, type MouseEvent } from 'react';

import './Switch.scss';

export interface SwitchProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type' | 'onChange'> {
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: (checked: boolean) => void;
  /** Non-blocking busy state: prevents repeated toggles via aria-disabled while keeping focus on the switch. */
  busy?: boolean;
}

export const Switch = forwardRef<HTMLButtonElement, SwitchProps>(
  (
    { checked, defaultChecked = false, onChange, busy = false, disabled = false, className, onClick, ...props },
    ref,
  ) => {
    const [uncontrolledChecked, setUncontrolledChecked] = useState(defaultChecked);
    const isControlled = checked !== undefined;
    const isChecked = isControlled ? checked : uncontrolledChecked;
    const isBlocked = disabled || busy;

    const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
      if (isBlocked) {
        event.preventDefault();
        return;
      }

      onClick?.(event);
      if (event.defaultPrevented) {
        return;
      }

      const nextChecked = !isChecked;
      if (!isControlled) {
        setUncontrolledChecked(nextChecked);
      }

      onChange?.(nextChecked);
    };

    return (
      <button
        {...props}
        ref={ref}
        type="button"
        role="switch"
        aria-checked={isChecked}
        aria-busy={busy || undefined}
        aria-disabled={busy || undefined}
        disabled={disabled}
        className={clsx('ui-switch', busy && 'ui-switch--busy', className)}
        onClick={handleClick}
      >
        <span className="ui-switch__thumb" aria-hidden="true" />
      </button>
    );
  },
);

Switch.displayName = 'Switch';
