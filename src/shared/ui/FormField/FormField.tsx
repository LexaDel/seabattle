import type { FC, ReactNode } from 'react';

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
          <span className="ui-field-label">{label}</span>
          {children}
        </label>
      ) : (
        children
      )}
      {hint !== undefined && error === undefined && (
        <p id={hintId} className="ui-field-hint">
          {hint}
        </p>
      )}
      {error !== undefined && (
        <p id={errorId} className="ui-field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
};
