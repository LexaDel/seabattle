import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { SegmentedControl } from '@/shared/ui';
import { useState } from 'react';

const VALUES = [
  { value: 'dark', label: 'Тёмная' },
  { value: 'light', label: 'Светлая' },
];

const meta = {
  title: 'Shared/SegmentedControl',
  component: SegmentedControl,
  args: {
    values: VALUES,
    activeValue: 'dark',
    size: 'md',
    onChange: () => {},
  },
} satisfies Meta<typeof SegmentedControl>;

export default meta;

type Story = StoryObj<typeof meta>;

const DefaultExample = () => {
  const [value, setValue] = useState('dark');

  return <SegmentedControl values={VALUES} activeValue={value} onChange={setValue} />;
};

const SmallExample = () => {
  const [value, setValue] = useState('dark');

  return <SegmentedControl values={VALUES} activeValue={value} onChange={setValue} size="sm" />;
};

export const Default: Story = {
  render: () => <DefaultExample />,
};

export const Small: Story = {
  render: () => <SmallExample />,
};

export const Light: Story = {
  globals: {
    theme: 'light',
  },
  render: () => <DefaultExample />,
};
