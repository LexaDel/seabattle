import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { FilterGroup, FilterGroupItem } from '@/shared/ui';
import { useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';

const meta = {
  title: 'Shared/FilterGroup',
  component: FilterGroup,
} satisfies Meta<typeof FilterGroup>;

export default meta;

type Story = StoryObj<typeof meta>;

const HorizontalDemo = () => {
  const [value, setValue] = useState('all');
  const handleAll = () => {
    setValue('all');
  };
  const handleWin = () => {
    setValue('win');
  };
  const handleLoss = () => {
    setValue('loss');
  };

  return (
    <FilterGroup aria-label="Результат">
      <FilterGroupItem active={value === 'all'} onClick={handleAll}>
        Все
      </FilterGroupItem>
      <FilterGroupItem active={value === 'win'} onClick={handleWin}>
        Победы
      </FilterGroupItem>
      <FilterGroupItem active={value === 'loss'} onClick={handleLoss}>
        Поражения
      </FilterGroupItem>
    </FilterGroup>
  );
};

export const Horizontal: Story = {
  args: {
    children: null,
  },
  render: () => <HorizontalDemo />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const wins = canvas.getByRole('button', { name: 'Победы' });
    const all = canvas.getByRole('button', { name: 'Все' });

    await userEvent.tab();
    await expect(all).toHaveFocus();

    await userEvent.click(wins);
    await expect(wins).toHaveFocus();
    await expect(wins.className).toContain('ui-filter-group__item--active');
    await expect(all.className).not.toContain('ui-filter-group__item--active');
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
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const disabled = canvas.getByRole('button', { name: 'Онлайн (скоро)' });

    await expect(disabled).toBeDisabled();
  },
};
