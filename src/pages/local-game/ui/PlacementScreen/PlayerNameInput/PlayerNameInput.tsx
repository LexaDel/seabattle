import type { ChangeEvent, FC } from 'react';

import { Input } from '@/shared/ui';

export interface PlayerNameInputProps {
  label: string;
  value: string;
  index: number;
  onNameChange: (index: number, value: string) => void;
}

export const PlayerNameInput: FC<PlayerNameInputProps> = ({ label, value, index, onNameChange }) => {
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    onNameChange(index, event.target.value);
  };

  return <Input label={label} value={value} onChange={handleChange} maxLength={24} autoComplete="off" />;
};
