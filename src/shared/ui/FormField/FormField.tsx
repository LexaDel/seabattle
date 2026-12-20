import type { FC, ReactNode } from 'react';

import { Typography } from '../Typography';

import './FormField.scss';

export interface FormFieldProps {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  htmlFor?: string;
  hintId?: string;
  errorId?: string;
  children: ReactNode;
}

export const FormField: FC<FormFieldProps> = ({ label, hint, error, htmlFor, hintId, errorId, children }) => {
  if (label === undefined && error === undefined && hint === undefined) {
    return <>{children}</>;
  }

  return (
    <div className="ui-field">
      {label !== undefined ? (
        <label className="ui-field__label" htmlFor={htmlFor}>
          <Typography as="span" variant="small" weight="medium" color="secondary" className="ui-field-label">
            {label}
          </Typography>
          {children}
        </label>
      ) : (
        children
      )}
      {hint !== undefined && error === undefined && (
        <Typography id={hintId} variant="caption" className="ui-field-hint">
          {hint}
        </Typography>
      )}
      {error !== undefined && (
        <Typography id={errorId} variant="caption" color="inherit" className="ui-field-error" role="alert">
          {error}
        </Typography>
      )}
    </div>
  );
};
