import type { FC } from 'react';

import * as React from 'react';

import './Form.scss';

interface FormProps {
  title: string;
  id: string;
}

export const Form: FC<FormProps> = ({ title, id }) => {
  return (
    <div className="form">
      <div className="form-title">{title}</div>
      <input id={id} type="text" placeholder={id} />
    </div>
  );
};
