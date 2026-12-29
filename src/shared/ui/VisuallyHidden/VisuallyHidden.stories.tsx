import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { VisuallyHidden } from '@/shared/ui';
import { expect, within } from 'storybook/test';

const meta = {
  title: 'Shared/VisuallyHidden',
  component: VisuallyHidden,
  args: {
    children: 'Текст только для скринридера',
  },
} satisfies Meta<typeof VisuallyHidden>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const text = within(canvasElement).getByText('Текст только для скринридера');

    await expect(text.tagName).toBe('SPAN');
    await expect(text).toHaveClass('ui-visually-hidden');
  },
};

export const LiveRegion: Story = {
  args: {
    as: 'p',
    role: 'status',
    'aria-live': 'polite',
    'aria-atomic': true,
    children: 'Приглашение отправлено',
  },
  play: async ({ canvasElement }) => {
    const status = within(canvasElement).getByRole('status');

    await expect(status.tagName).toBe('P');
    await expect(status).toHaveAttribute('aria-live', 'polite');
    await expect(status).toHaveAttribute('aria-atomic', 'true');
    await expect(status).toHaveClass('ui-visually-hidden');
  },
};
