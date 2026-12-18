import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { Button, PageHeader } from '@/shared/ui';

const meta = {
  title: 'Shared/PageHeader',
  component: PageHeader,
  args: {
    title: 'Статистика',
    subtitle: 'Обзор последних игр и показателей',
  },
} satisfies Meta<typeof PageHeader>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithActions: Story = {
  args: {
    actions: <Button variant="secondary">Экспорт</Button>,
  },
};
