import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { SelectionCard } from '@/shared/ui';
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

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const card = canvas.getByRole('button', { name: /Против компьютера/ });

    await userEvent.tab();
    await expect(card).toHaveFocus();
    await userEvent.click(card);
    await expect(args.onClick).toHaveBeenCalled();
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
