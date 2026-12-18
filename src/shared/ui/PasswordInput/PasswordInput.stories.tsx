import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { PasswordInput } from '@/shared/ui';
import { expect, userEvent, within } from 'storybook/test';

const meta = {
  title: 'Shared/PasswordInput',
  component: PasswordInput,
  args: {
    label: 'Пароль',
    placeholder: 'Введите пароль',
  },
} satisfies Meta<typeof PasswordInput>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByLabelText('Пароль');
    const toggle = canvas.getByRole('button', { name: 'Показать пароль' });

    await userEvent.tab();
    await expect(input).toHaveFocus();

    await userEvent.click(toggle);
    await expect(input).toHaveAttribute('type', 'text');
    await expect(canvas.getByRole('button', { name: 'Скрыть пароль' })).toHaveFocus();
  },
};

export const Error: Story = {
  args: {
    error: 'Слишком короткий пароль',
    hint: 'Минимум 8 символов',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByLabelText('Пароль').getAttribute('aria-invalid')).toBe('true');
    await expect(canvas.getByRole('alert').textContent).toBe('Слишком короткий пароль');
  },
};

export const Disabled: Story = {
  args: {
    disabled: true,
    defaultValue: 'secret123',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByLabelText('Пароль')).toBeDisabled();
    await expect(canvas.getByRole('button', { name: 'Показать пароль' })).toBeDisabled();
  },
};

export const LongText: Story = {
  args: {
    label: 'Очень длинный пароль для проверки длинного текста и переноса подсказки',
    hint: 'Подсказка тоже может быть длинной и должна оставаться читаемой на узком экране.',
    defaultValue: 'very-long-password-value-for-layout-check',
  },
  render: (args) => (
    <div style={{ width: 320 }}>
      <PasswordInput {...args} />
    </div>
  ),
};
