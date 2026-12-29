import type { SwitchProps } from '@/shared/ui';
import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { Switch, Typography } from '@/shared/ui';
import { useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';

const meta = {
  title: 'Shared/Switch',
  component: Switch,
  args: {
    'aria-label': 'Офлайн режим',
  },
} satisfies Meta<typeof Switch>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const switchEl = canvas.getByRole('switch', { name: 'Офлайн режим' });

    await userEvent.tab();
    await expect(switchEl).toHaveFocus();

    await userEvent.keyboard(' ');
    await expect(switchEl).toHaveAttribute('aria-checked', 'true');
    await expect(switchEl).toHaveFocus();

    await userEvent.keyboard(' ');
    await expect(switchEl).toHaveAttribute('aria-checked', 'false');
    await expect(switchEl).toHaveFocus();
  },
};

const WithLabelDemo = (args: SwitchProps) => {
  const [checked, setChecked] = useState(false);

  return (
    <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
      <Typography as="span" variant="body" weight="semibold" id="switch-demo-label">
        Отображаться офлайн
      </Typography>
      <Switch {...args} checked={checked} onChange={setChecked} aria-labelledby="switch-demo-label" />
    </div>
  );
};

export const WithLabel: Story = {
  render: (args) => <WithLabelDemo {...args} />,
};

export const Checked: Story = {
  args: {
    defaultChecked: true,
  },
};

export const Busy: Story = {
  args: {
    defaultChecked: true,
    busy: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const switchEl = canvas.getByRole('switch', { name: 'Офлайн режим' });

    switchEl.focus();
    await expect(switchEl).toHaveFocus();
    await expect(switchEl).toHaveAttribute('aria-disabled', 'true');
    await expect(switchEl).toHaveAttribute('aria-busy', 'true');

    await userEvent.keyboard(' ');
    await expect(switchEl).toHaveAttribute('aria-checked', 'true');
    await expect(switchEl).toHaveFocus();
  },
};

export const Disabled: Story = {
  args: {
    disabled: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('switch', { name: 'Офлайн режим' })).toBeDisabled();
  },
};

export const Light: Story = {
  globals: {
    theme: 'light',
  },
};
