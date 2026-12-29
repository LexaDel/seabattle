import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { expect, fn, userEvent, within } from 'storybook/test';

import { ModalActions } from './ModalActions';

const meta = {
  title: 'Shared/ModalActions',
  component: ModalActions,
  decorators: [
    (Story) => (
      <div
        style={{
          background: 'var(--surface-panel)',
          border: '1px solid var(--line)',
          borderRadius: 'var(--radius-xl)',
          maxWidth: 440,
          padding: 24,
        }}
      >
        <Story />
      </div>
    ),
  ],
  args: {
    secondaryAction: { label: 'Отклонить', onClick: fn() },
    primaryAction: { label: 'Принять', onClick: fn() },
  },
} satisfies Meta<typeof ModalActions>;

export default meta;

type Story = StoryObj<typeof meta>;

export const TwoButtons: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const buttons = canvas.getAllByRole('button');

    await expect(buttons.map((b) => b.textContent)).toEqual(['Отклонить', 'Принять']);
    await userEvent.click(buttons[1] as HTMLElement);
    await expect(canvas.getByRole('button', { name: 'Принять' })).toBeEnabled();
  },
};

export const SingleButtonStretch: Story = {
  args: {
    align: 'stretch',
    secondaryAction: undefined,
    primaryAction: { label: 'Понятно' },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByRole('button')).toHaveLength(1);
    await expect(canvas.getByRole('button', { name: 'Понятно' })).toBeVisible();
  },
};

export const BusyAriaDisabled: Story = {
  args: {
    secondaryAction: { label: 'Отмена', ariaDisabled: true },
    primaryAction: { label: 'Удаляем…', variant: 'danger', ariaDisabled: true, busy: true },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const primary = canvas.getByRole('button', { name: 'Удаляем…' });

    await expect(primary).toHaveAttribute('aria-busy', 'true');
    await expect(primary).toHaveAttribute('aria-disabled', 'true');
  },
};

export const StackOnMobile: Story = {
  parameters: {
    viewport: { defaultViewport: 'mobile360' },
  },
  args: {
    stackOnMobile: true,
  },
};

export const Light: Story = {
  globals: {
    theme: 'light',
  },
  args: {
    primaryAction: { label: 'Принять', variant: 'secondary' },
  },
};
