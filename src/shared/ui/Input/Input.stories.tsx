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
    defaultValue: 'captain@fleet.sea',
    valid: true,
  },
};

export const Error: Story = {
  args: {
    label: 'Пароль',
    defaultValue: '123',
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
    defaultValue: 'captain@fleet.sea',
    disabled: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByLabelText('Email')).toBeDisabled();
  },
};

export const Code: Story = {
  args: {
    label: 'Код комнаты',
    placeholder: 'ABC23456',
    variant: 'code',
    maxLength: 8,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByLabelText('Код комнаты').className).toContain('ui-input--code');
  },
};

export const LongText: Story = {
  args: {
    label: 'Очень длинная метка поля для проверки переноса и в ограниченной ширине',
    hint: 'Длинная подсказка: используйте адрес электронной почты, который вы сможете подтвердить позже.',
    defaultValue: 'very-long-email-address-for-layout-check@example-seabattle-domain.test',
  },
  render: (args) => (
    <div style={{ width: 320 }}>
      <Input {...args} />
    </div>
  ),
};
