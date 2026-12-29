import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { Button } from '@/shared/ui';
import { expect, fn, userEvent, within } from 'storybook/test';

const meta = {
  title: 'Shared/Button',
  component: Button,
  args: {
    children: 'Кнопка',
    onClick: fn(),
  },
} satisfies Meta<typeof Button>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Primary: Story = {
  args: {
    variant: 'primary',
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const button = canvas.getByRole('button');

    await expect(button).toBeEnabled();

    await userEvent.click(button);
    await expect(args.onClick).toHaveBeenCalledTimes(1);
    await expect(button).toHaveFocus();

    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard(' ');
    await expect(args.onClick).toHaveBeenCalledTimes(3);
  },
};

export const Secondary: Story = {
  args: {
    variant: 'secondary',
    children: 'Вторичная',
  },
};

export const Danger: Story = {
  args: {
    variant: 'danger',
    children: 'Опасное действие',
  },
};

export const Ghost: Story = {
  args: {
    variant: 'ghost',
    children: 'Ghost',
  },
};

export const Link: Story = {
  args: {
    variant: 'link',
    children: 'Ссылка-кнопка',
  },
};

export const Sizes: Story = {
  render: (args) => (
    <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
      <Button {...args} size="sm">
        Small
      </Button>
      <Button {...args}>Base</Button>
    </div>
  ),
  args: {
    variant: 'primary',
    children: 'Base',
  },
};

export const Block: Story = {
  args: {
    variant: 'primary',
    block: true,
    children: 'Кнопка на всю ширину',
  },
};

export const Disabled: Story = {
  render: (args) => (
    <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
      <Button {...args} variant="primary" disabled>
        Primary
      </Button>
      <Button variant="secondary" disabled>
        Secondary
      </Button>
      <Button variant="danger" disabled>
        Danger
      </Button>
      <Button variant="ghost" disabled>
        Ghost
      </Button>
    </div>
  ),
  args: {
    children: 'Primary',
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const button = canvas.getByRole('button', { name: 'Primary' });

    await expect(button).toBeDisabled();
    await expect(canvas.getByRole('button', { name: 'Secondary' })).toBeDisabled();
    await expect(canvas.getByRole('button', { name: 'Danger' })).toBeDisabled();
    await expect(canvas.getByRole('button', { name: 'Ghost' })).toBeDisabled();

    await userEvent.click(button, { pointerEventsCheck: 0 });
    await expect(args.onClick).not.toHaveBeenCalled();
  },
};

export const Light: Story = {
  globals: {
    theme: 'light',
  },
  render: (args) => (
    <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
      <Button {...args} variant="primary">
        Primary
      </Button>
      <Button {...args} variant="danger">
        Danger
      </Button>
      <Button {...args} variant="secondary">
        Secondary
      </Button>
      <Button {...args} variant="ghost">
        Ghost
      </Button>
    </div>
  ),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const primary = canvas.getByRole('button', { name: 'Primary' });

    await expect(primary).toBeEnabled();
    await expect(canvas.getByRole('button', { name: 'Danger' })).toBeEnabled();
    await expect(canvas.getByRole('button', { name: 'Secondary' })).toBeEnabled();
    await expect(canvas.getByRole('button', { name: 'Ghost' })).toBeEnabled();

    await userEvent.click(primary);
    await expect(args.onClick).toHaveBeenCalledTimes(1);
  },
};

export const LongText: Story = {
  args: {
    variant: 'primary',
    children: 'Очень длинный текст кнопки для проверки переноса и переполнения',
  },
  render: (args) => (
    <div style={{ width: 320 }}>
      <Button {...args} />
    </div>
  ),
};
