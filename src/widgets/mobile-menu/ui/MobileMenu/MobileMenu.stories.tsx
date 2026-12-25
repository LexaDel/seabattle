import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { MainNav } from '@/widgets/navigation';
import { expect, fn, userEvent, within } from 'storybook/test';

import { MobileMenu } from './MobileMenu';

const meta = {
  title: 'Widgets/MobileMenu',
  component: MobileMenu,
  args: {
    isOpen: true,
    onClose: fn(),
    navigation: <MainNav variant="mobile" onNavigate={fn()} />,
    profilePath: '/profile',
    loginPath: '/login',
    isAuthPage: false,
    isServerUnavailable: false,
    user: null,
    theme: 'dark',
    onThemeChange: fn(),
    onLogout: fn(),
    onNavigate: fn(),
  },
  parameters: {
    layout: 'fullscreen',
    viewport: { defaultViewport: 'mobile360' },
  },
} satisfies Meta<typeof MobileMenu>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Guest: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('dialog', { name: 'Меню' })).toBeInTheDocument();
    await expect(canvas.getByRole('button', { name: 'Закрыть меню' })).toBeInTheDocument();
  },
};

export const Authenticated: Story = {
  args: {
    user: {
      displayName: 'Player One',
      email: 'player@example.com',
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Выйти' })).toBeInTheDocument();
    await userEvent.click(canvas.getByRole('button', { name: 'Закрыть меню' }));
  },
};

export const Light: Story = {
  globals: {
    theme: 'light',
  },
  args: {
    user: {
      displayName: 'Player One',
      email: 'player@example.com',
    },
  },
};

export const DesktopViewport: Story = {
  parameters: {
    viewport: { defaultViewport: 'desktop1440' },
  },
};
