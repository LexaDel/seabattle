import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { fn } from 'storybook/test';

import { RegisterScreen } from './RegisterScreen';

const meta = {
  title: 'Pages/RegisterScreen',
  component: RegisterScreen,
  args: {
    onBack: fn(),
    onLogin: fn(),
  },
} satisfies Meta<typeof RegisterScreen>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
