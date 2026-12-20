import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { fn } from 'storybook/test';

import { AuthScreen } from './AuthScreen';

const meta = {
  title: 'Pages/AuthScreen',
  component: AuthScreen,
  args: {
    onBack: fn(),
    onRegister: fn(),
  },
} satisfies Meta<typeof AuthScreen>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Login: Story = {};

export const ForgotPassword: Story = {
  args: {
    initialMode: 'forgot-password',
  },
};

export const ResetPassword: Story = {
  args: {
    initialMode: 'reset-password',
    token: 'demo-token',
  },
};

export const VerifyEmail: Story = {
  args: {
    initialMode: 'verify-email',
    token: 'demo-token',
  },
};
