import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { MainNav } from '@/widgets/navigation';

const meta = {
  title: 'Widgets/Navigation/MainNav',
  component: MainNav,
  args: {
    variant: 'desktop',
  },
} satisfies Meta<typeof MainNav>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Desktop: Story = {};

export const Mobile: Story = {
  args: {
    variant: 'mobile',
  },
};

export const Light: Story = {
  globals: {
    theme: 'light',
  },
};
