import type { IconName } from '@/shared/ui';
import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { Icon } from '@/shared/ui';

const meta = {
  title: 'Shared/Icon',
  component: Icon,
  args: {
    name: 'anchor',
    size: 'md',
  },
  argTypes: {
    name: {
      control: 'select',
      options: [
        'anchor',
        'gamepad',
        'target',
        'history',
        'trophy',
        'bar-chart',
        'layers',
        'globe',
        'sun',
        'moon',
        'burger',
        'close',
        'chevron-down',
        'chevron-right',
        'check',
        'logout',
        'users',
        'trash',
      ],
    },
    size: {
      control: 'select',
      options: ['sm', 'md'],
    },
  },
} satisfies Meta<typeof Icon>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Small: Story = {
  args: {
    size: 'sm',
  },
};

const ICON_NAMES: IconName[] = [
  'anchor',
  'gamepad',
  'target',
  'history',
  'trophy',
  'bar-chart',
  'layers',
  'globe',
  'sun',
  'moon',
  'burger',
  'close',
  'chevron-down',
  'chevron-right',
  'check',
  'logout',
  'users',
  'trash',
];

export const AllIcons: Story = {
  render: () => (
    <div style={{ color: 'var(--text-primary)', display: 'flex', flexWrap: 'wrap', gap: 12 }}>
      {ICON_NAMES.map((name) => (
        <span key={name} title={name} style={{ display: 'inline-flex', padding: 8 }}>
          <Icon name={name} />
        </span>
      ))}
    </div>
  ),
};

export const Light: Story = {
  globals: {
    theme: 'light',
  },
};
