import type { FC } from 'react';

import { Input } from '@/shared/ui/Input';

import './Form.scss';

interface FormProps {
  title: string;
  id: string;
}

export const Form: FC<FormProps> = ({ title, id }) => {
  return (
    <div className="form">
      <label className="form-title" htmlFor={id}>
        {title}
      </label>
      <Input id={id} type="text" placeholder={id} />
    </div>
  );
};
