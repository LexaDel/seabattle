import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { SelectionCard } from '@/shared/ui';
import { useState } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';

const meta = {
  title: 'Shared/SelectionCard',
  component: SelectionCard,
  args: {
    icon: '🤖',
    title: 'Против компьютера',
    description: 'Тренировка против ИИ. Можно выбрать сложность.',
    badge: 'Офлайн',
    onClick: fn(),
  },
} satisfies Meta<typeof SelectionCard>;

export default meta;

type Story = StoryObj<typeof meta>;

const SelectionDemo = () => {
  const [selected, setSelected] = useState<'ai' | 'hotseat'>('ai');
  const handleSelectAi = () => {
    setSelected('ai');
  };
  const handleSelectHotseat = () => {
    setSelected('hotseat');
  };

  return (
    <div style={{ display: 'grid', gap: 16, width: 320 }}>
      <SelectionCard
        icon="🤖"
        title="Против компьютера"
        description="Тренировка против ИИ."
        selected={selected === 'ai'}
        onClick={handleSelectAi}
      />
      <SelectionCard
        icon="👥"
        title="Игра вдвоём"
        description="Два игрока на одном устройстве."
        selected={selected === 'hotseat'}
        onClick={handleSelectHotseat}
      />
    </div>
  );
};

export const Default: Story = {
  render: () => <SelectionDemo />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const ai = canvas.getByRole('button', { name: /Против компьютера/ });
    const hotseat = canvas.getByRole('button', { name: /Игра вдвоём/ });

    await expect(ai.getAttribute('aria-pressed')).toBe('true');
    await expect(hotseat.getAttribute('aria-pressed')).toBe('false');

    await userEvent.tab();
    await expect(ai).toHaveFocus();

    await userEvent.click(hotseat);
    await expect(hotseat).toHaveFocus();
    await expect(hotseat.getAttribute('aria-pressed')).toBe('true');
    await expect(ai.getAttribute('aria-pressed')).toBe('false');

    await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
    await expect(ai).toHaveFocus();
    await userEvent.keyboard(' ');
    await expect(ai.getAttribute('aria-pressed')).toBe('true');
  },
};

export const Selected: Story = {
  args: {
    selected: true,
  },
};

export const Centered: Story = {
  args: {
    alignContent: 'center',
    title: 'Сложная',
    description: 'Для опытных игроков.',
    icon: '⚓',
    badge: undefined,
  },
};

export const Disabled: Story = {
  args: {
    disabled: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: /Против компьютера/ })).toBeDisabled();
  },
};
