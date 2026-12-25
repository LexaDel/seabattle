import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { MobileLanguageSwitcher } from '@/features/i18n';

const meta = {
  title: 'Features/I18n/MobileLanguageSwitcher',
  component: MobileLanguageSwitcher,
} satisfies Meta<typeof MobileLanguageSwitcher>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Light: Story = {
  globals: {
    theme: 'light',
  },
};
