import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { Input } from '@/shared/ui';
import { expect, fn, userEvent, within } from 'storybook/test';

const meta = {
  title: 'Shared/Input',
  component: Input,
  args: {
    label: 'Email',
    placeholder: 'captain@fleet.sea',
    onChange: fn(),
  },
} satisfies Meta<typeof Input>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByLabelText('Email');

    await userEvent.tab();
    await expect(input).toHaveFocus();

    await userEvent.type(input, 'a@b.c');
    await expect(args.onChange).toHaveBeenCalled();
  },
};

export const WithHint: Story = {
  args: {
    hint: 'Используйте рабочий email',
  },
};

export const Valid: Story = {
  args: {
    value: 'captain@fleet.sea',
    valid: true,
  },
};

export const Error: Story = {
  args: {
    label: 'Пароль',
    value: '123',
    error: 'Слишком короткий пароль',
    hint: 'Минимум 8 символов',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByLabelText('Пароль');

    await expect(input.getAttribute('aria-invalid')).toBe('true');
    await expect(canvas.getByRole('alert').textContent).toBe('Слишком короткий пароль');
    await expect(canvas.queryByText('Минимум 8 символов')).toBeNull();
  },
};

export const Disabled: Story = {
  args: {
    value: 'captain@fleet.sea',
    disabled: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByLabelText('Email')).toBeDisabled();
  },
};
