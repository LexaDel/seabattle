import type { ThemeValue } from '@/features/theme';
import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { ThemeSegmentedControl } from '@/features/theme';
import { useState } from 'react';

const meta = {
  title: 'Features/Theme/ThemeSegmentedControl',
  component: ThemeSegmentedControl,
  args: {
    theme: 'dark',
    onChange: () => {},
  },
} satisfies Meta<typeof ThemeSegmentedControl>;

export default meta;

type Story = StoryObj<typeof meta>;

const DefaultExample = () => {
  const [theme, setTheme] = useState<ThemeValue>('dark');

  return <ThemeSegmentedControl theme={theme} onChange={setTheme} />;
};

export const Default: Story = {
  render: () => <DefaultExample />,
};

export const Light: Story = {
  globals: {
    theme: 'light',
  },
  render: () => <DefaultExample />,
};
