import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { IconButton } from '@/shared/ui';
import { expect, fn, userEvent, within } from 'storybook/test';

const meta = {
  title: 'Shared/IconButton',
  component: IconButton,
  args: {
    children: 'i',
    'aria-label': 'Показать информацию',
    onClick: fn(),
  },
} satisfies Meta<typeof IconButton>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const button = canvas.getByRole('button', { name: 'Показать информацию' });

    await expect(button).toBeEnabled();
    await userEvent.click(button);
    await expect(args.onClick).toHaveBeenCalledTimes(1);
    await expect(button).toHaveFocus();
  },
};

export const Question: Story = {
  args: {
    children: '?',
    'aria-label': 'Показать подсказку',
  },
};

export const Sizes: Story = {
  render: (args) => (
    <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
      <IconButton {...args} size="sm" aria-label="Маленькая">
        i
      </IconButton>
      <IconButton {...args} size="md" aria-label="Средняя">
        i
      </IconButton>
    </div>
  ),
};

export const Disabled: Story = {
  args: {
    disabled: true,
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const button = canvas.getByRole('button', { name: 'Показать информацию' });

    await expect(button).toBeDisabled();
    await userEvent.click(button, { pointerEventsCheck: 0 });
    await expect(args.onClick).not.toHaveBeenCalled();
  },
};
