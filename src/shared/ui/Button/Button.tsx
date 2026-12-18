import clsx from 'clsx';
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';

import { hasContent } from '../../lib';

import './Button.scss';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /**
   * Is this the principal call to action on the page?
   */
  primary?: boolean;
  /**
   * Visual variant of the button.
   */
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'link';
  /**
   * How large should the button be?
   */
  size?: 'sm' | 'small' | 'medium' | 'large';
  /**
   * Makes the button take full available width.
   */
  block?: boolean;
  /**
   * Icon rendered inside the button.
   */
  icon?: ReactNode;
  /**
   * Icon position relative to button text.
   */
  iconPosition?: 'start' | 'end';
  /**
   * Button contents
   */
  children?: ReactNode;
  /**
   * Optional click handler
   */
  onClick?: () => void;
}

/**
 * Primary UI component for user interactions
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      primary = false,
      variant,
      size = 'medium',
      block = false,
      icon,
      iconPosition = 'start',
      children,
      className,
      style,
      ...props
    },
    ref,
  ) => {
    const resolvedVariant = variant ?? (primary ? 'primary' : 'secondary');
    const mode = `ui-button--${resolvedVariant}`;
    const sizeClass = resolvedVariant === 'link' ? undefined : `ui-button--${size}`;

    return (
      <button
        type="button"
        ref={ref}
        {...props}
        className={clsx('ui-button', mode, sizeClass, block && 'ui-button--block', className)}
        style={style}
        aria-label={props['aria-label'] ?? (typeof children === 'string' ? children : undefined)}
      >
        {icon === undefined ? (
          children
        ) : (
          <>
            {iconPosition === 'start' && (
              <span className="ui-button__icon" aria-hidden="true">
                {icon}
              </span>
            )}
            {hasContent(children) && <span className="ui-button__label">{children}</span>}
            {iconPosition === 'end' && (
              <span className="ui-button__icon" aria-hidden="true">
                {icon}
              </span>
            )}
          </>
        )}
      </button>
    );
  },
);

Button.displayName = 'Button';
