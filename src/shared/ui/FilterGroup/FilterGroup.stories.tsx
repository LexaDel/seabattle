import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { FilterGroup, FilterGroupItem } from '@/shared/ui';
import { useState } from 'react';

const meta = {
  title: 'Shared/FilterGroup',
  component: FilterGroup,
} satisfies Meta<typeof FilterGroup>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Horizontal: Story = {
  args: {
    children: null,
  },
  render: () => {
    const [value, setValue] = useState('all');

    return (
      <FilterGroup aria-label="Результат">
        <FilterGroupItem active={value === 'all'} onClick={() => setValue('all')}>
          Все
        </FilterGroupItem>
        <FilterGroupItem active={value === 'win'} onClick={() => setValue('win')}>
          Победы
        </FilterGroupItem>
        <FilterGroupItem active={value === 'loss'} onClick={() => setValue('loss')}>
          Поражения
        </FilterGroupItem>
      </FilterGroup>
    );
  },
};

export const Vertical: Story = {
  args: {
    children: null,
  },
  render: () => (
    <FilterGroup orientation="vertical" aria-label="Режим" style={{ width: 220 }}>
      <FilterGroupItem active>Все</FilterGroupItem>
      <FilterGroupItem>Локальная игра</FilterGroupItem>
      <FilterGroupItem disabled>Онлайн (скоро)</FilterGroupItem>
    </FilterGroup>
  ),
};
