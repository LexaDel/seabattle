import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { DesktopLanguageSwitcher } from '@/features/i18n';

const meta = {
  title: 'Features/I18n/DesktopLanguageSwitcher',
  component: DesktopLanguageSwitcher,
} satisfies Meta<typeof DesktopLanguageSwitcher>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Light: Story = {
  globals: {
    theme: 'light',
  },
};
