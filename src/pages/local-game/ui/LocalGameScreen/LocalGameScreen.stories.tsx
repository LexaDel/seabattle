import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { fn } from 'storybook/test';

import { LocalGameScreen } from './LocalGameScreen';

const meta = {
  title: 'Pages/LocalGameScreen',
  component: LocalGameScreen,
  args: {
    onBack: fn(),
  },
} satisfies Meta<typeof LocalGameScreen>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
