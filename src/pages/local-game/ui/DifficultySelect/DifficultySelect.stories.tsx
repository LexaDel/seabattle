import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { fn } from 'storybook/test';

import { DifficultySelect } from './DifficultySelect';

const meta = {
  title: 'Pages/DifficultySelect',
  component: DifficultySelect,
  args: {
    onSelect: fn(),
  },
} satisfies Meta<typeof DifficultySelect>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
