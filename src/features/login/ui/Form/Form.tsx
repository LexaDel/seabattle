import type { FC } from 'react';

import { Input } from '@/shared/ui';

import './Form.scss';

interface FormProps {
  title: string;
  id: string;
}

export const Form: FC<FormProps> = ({ title, id }) => {
  return (
    <div className="form">
      <Input id={id} label={title} type="text" placeholder={id} />
    </div>
  );
};
