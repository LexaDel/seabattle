import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { Popover } from '@/shared/ui';

const meta = {
  title: 'Shared/Popover',
  component: Popover,
  args: {
    trigger: 'RU',
    align: 'end',
    children: null,
  },
} satisfies Meta<typeof Popover>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <div style={{ padding: 40 }}>
      <Popover {...args} trigger={args.trigger ?? 'RU'}>
        <button type="button" role="menuitemradio" aria-checked="true">
          Русский
        </button>
        <button type="button" role="menuitemradio" aria-checked="false">
          English
        </button>
      </Popover>
    </div>
  ),
};

export const Light: Story = {
  globals: {
    theme: 'light',
  },
  render: (args) => (
    <div style={{ padding: 40 }}>
      <Popover {...args} trigger={args.trigger ?? 'RU'}>
        <button type="button" role="menuitemradio" aria-checked="true">
          Русский
        </button>
        <button type="button" role="menuitemradio" aria-checked="false">
          English
        </button>
      </Popover>
    </div>
  ),
};
