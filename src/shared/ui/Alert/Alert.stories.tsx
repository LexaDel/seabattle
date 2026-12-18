import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { Alert } from '@/shared/ui';

const meta = {
  title: 'Shared/Alert',
  component: Alert,
  args: {
    variant: 'error',
    children: 'Не удалось сохранить изменения.',
  },
} satisfies Meta<typeof Alert>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Error: Story = {};

export const Success: Story = {
  args: {
    variant: 'success',
    children: 'Профиль успешно сохранён.',
  },
};

export const WithIcon: Story = {
  args: {
    variant: 'error',
    icon: '!',
    children: 'Проверьте введённые данные.',
  },
};

export const LongText: Story = {
  args: {
    variant: 'success',
    children: 'Операция выполнена успешно, но обработка заняла больше времени, чем обычно. Проверьте детали в профиле.',
  },
  render: (args) => (
    <div style={{ width: 360 }}>
      <Alert {...args} />
    </div>
  ),
};
