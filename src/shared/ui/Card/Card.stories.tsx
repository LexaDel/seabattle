import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { Card } from '@/shared/ui';

const meta = {
  title: 'Shared/Card',
  component: Card,
  args: {
    children: 'Содержимое карточки',
  },
} satisfies Meta<typeof Card>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
