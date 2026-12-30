import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { AUTH_USER_FIXTURE } from '@/test/fixtures';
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
  globals: { viewport: 'mobile360' },
  parameters: {
    layout: 'fullscreen',
    auth: { user: null, status: 'guest' },
  },
} satisfies Meta<typeof MobileMenu>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Guest: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('dialog', { name: 'Меню' })).toBeInTheDocument();
    await expect(canvas.getByRole('button', { name: 'Закрыть меню' })).toBeInTheDocument();
    await expect(canvas.queryByRole('link', { name: 'История' })).not.toBeInTheDocument();
    await expect(canvas.queryByRole('link', { name: 'Рейтинг' })).not.toBeInTheDocument();
  },
};

export const Authenticated: Story = {
  args: {
    user: {
      displayName: 'Player One',
      email: 'player@example.com',
    },
  },
  parameters: {
    auth: { user: AUTH_USER_FIXTURE, status: 'authenticated' },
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
  parameters: {
    auth: { user: AUTH_USER_FIXTURE, status: 'authenticated' },
  },
};

export const DesktopViewport: Story = {
  globals: { viewport: 'desktop1440' },
};
