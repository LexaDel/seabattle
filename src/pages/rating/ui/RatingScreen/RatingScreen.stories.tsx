import type { Meta, StoryObj } from '@storybook/react-webpack5';
import type { FC, ReactNode } from 'react';

import { getAuthTokens, useAuthTokens } from '@/features/auth';
import { AUTH_USER_FIXTURE, makeRatingListResult } from '@/test/fixtures';
import { installStoryFetchMock } from '@/test/storyFetchMock';
import { useLayoutEffect } from 'react';
import { expect, fn, within } from 'storybook/test';

import { RatingScreen } from './RatingScreen';

const RatingScreenMockProvider: FC<{ children: ReactNode }> = ({ children }) => {
  const { setTokens, clearTokens } = useAuthTokens();

  useLayoutEffect(() => {
    const previousTokens = getAuthTokens();
    setTokens({ accessToken: 'rating-screen-access', refreshToken: 'rating-screen-refresh' });
    const result = makeRatingListResult({ pagination: { page: 1, limit: 100, total: 10, totalPages: 1 } });

    const cleanupFetchMock = installStoryFetchMock(async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (new URL(url, window.location.origin).pathname !== '/api/v1/rating') {
        return null;
      }

      return new Response(JSON.stringify({ success: true, data: result }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    return () => {
      cleanupFetchMock();
      if (previousTokens !== null) {
        setTokens(previousTokens);
      } else {
        clearTokens();
      }
    };
  }, [setTokens, clearTokens]);

  return <>{children}</>;
};

const meta = {
  title: 'Pages/RatingScreen',
  component: RatingScreen,
  parameters: {
    // a11y is checked in postVisit of .storybook/test-runner.ts via axe-playwright.
    a11y: { test: 'off' },
    auth: { user: AUTH_USER_FIXTURE },
  },
  args: {
    onPlayOnline: fn(),
  },
  decorators: [
    (Story) => (
      <RatingScreenMockProvider>
        <Story />
      </RatingScreenMockProvider>
    ),
  ],
} satisfies Meta<typeof RatingScreen>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await canvas.findByRole('heading', { name: 'Рейтинг игроков' });
    await canvas.findByText('Игроков в рейтинге: 10');
    await expect(canvas.getByRole('list', { name: 'Три лучших игрока' })).toBeVisible();
  },
};

export const LightMobile: Story = {
  globals: { theme: 'light', viewport: 'mobile360' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await canvas.findByText('Игроков в рейтинге: 10');
    await expect(canvas.getByRole('heading', { name: 'Рейтинг игроков' })).toBeVisible();
  },
};
