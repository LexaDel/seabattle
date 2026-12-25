import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { BottomSheet } from '@/shared/ui';
import { useState } from 'react';

const meta = {
  title: 'Shared/BottomSheet',
  component: BottomSheet,
  args: {
    isOpen: true,
    title: 'Выбор языка',
    onClose: () => {},
    children: null,
  },
} satisfies Meta<typeof BottomSheet>;

export default meta;

type Story = StoryObj<typeof meta>;

const DefaultExample = () => {
  const [isOpen, setIsOpen] = useState(true);

  return (
    <div style={{ padding: 24 }}>
      <button type="button" onClick={() => setIsOpen(true)}>
        Open
      </button>
      <BottomSheet isOpen={isOpen} onClose={() => setIsOpen(false)} title="Выбор языка">
        <div style={{ padding: '8px 16px' }}>Контент шторки</div>
      </BottomSheet>
    </div>
  );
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
