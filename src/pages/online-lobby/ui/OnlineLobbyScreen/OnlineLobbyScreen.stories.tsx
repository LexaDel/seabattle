import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { fn } from 'storybook/test';

import { OnlineLobbyScreen } from './OnlineLobbyScreen';

const meta = {
  title: 'Pages/OnlineLobbyScreen',
  component: OnlineLobbyScreen,
  args: {
    onBack: fn(),
  },
  parameters: {
    auth: {
      status: 'anonymous',
    },
  },
} satisfies Meta<typeof OnlineLobbyScreen>;

export default meta;

type Story = StoryObj<typeof meta>;

export const RequiresAuth: Story = {};
