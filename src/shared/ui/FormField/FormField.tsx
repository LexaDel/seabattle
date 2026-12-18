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
  const control = (
    <>
      {label !== undefined && <span className="ui-field-label">{label}</span>}
      {children}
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
    </>
  );

  if (label !== undefined) {
    return (
      <label className="ui-field" htmlFor={htmlFor}>
        {control}
      </label>
    );
  }

  if (error !== undefined || hint !== undefined) {
    return <div className="ui-field">{control}</div>;
  }

  return <>{children}</>;
};
