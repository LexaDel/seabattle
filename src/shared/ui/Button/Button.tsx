import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';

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
   * What background color to use
   */
  backgroundColor?: string;
  /**
   * How large should the button be?
   */
  size?: 'sm' | 'small' | 'medium' | 'large';
  /**
   * Button contents
   */
  children: ReactNode;
  /**
   * Optional click handler
   */
  onClick?: () => void;
}

/**
 * Primary UI component for user interactions
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ primary = false, variant, size = 'medium', backgroundColor, children, className, style, ...props }, ref) => {
    const resolvedVariant = variant ?? (primary ? 'primary' : 'secondary');
    const mode = `ui-button--${resolvedVariant}`;
    const sizeClass = resolvedVariant === 'link' ? undefined : `ui-button--${size}`;

    return (
      <button
        type="button"
        ref={ref}
        {...props}
        className={['ui-button', mode, sizeClass, className].filter(Boolean).join(' ')}
        style={{ ...(backgroundColor ? { backgroundColor } : {}), ...style }}
        aria-label={props['aria-label'] ?? (typeof children === 'string' ? children : undefined)}
      >
        {children}
      </button>
    );
  },
);

Button.displayName = 'Button';
