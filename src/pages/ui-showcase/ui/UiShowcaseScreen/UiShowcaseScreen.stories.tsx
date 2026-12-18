import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { UiShowcaseScreen } from './UiShowcaseScreen';

const meta = {
  title: 'Pages/UiShowcaseScreen',
  component: UiShowcaseScreen,
} satisfies Meta<typeof UiShowcaseScreen>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
