import type { Meta, StoryObj } from '@storybook/react-webpack5';
import type { FC, ReactNode } from 'react';

import { getAuthTokens, useAuthTokens } from '@/features/auth';
import { installStoryFetchMock } from '@/test/storyFetchMock';
import { useLayoutEffect } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import { PresenceVisibilityPanel } from './PresenceVisibilityPanel';

type Scenario = 'success' | 'saving' | 'error-once' | 'error';

const STORY_TOKENS = { accessToken: 'story-access', refreshToken: 'story-refresh' };
const STORY_USER_ID = 'presence-story-user';
const STORAGE_KEY = `seabattle.presence-mode.${STORY_USER_ID}`;

const PresenceMockProvider: FC<{ scenario: Scenario; children: ReactNode }> = ({ scenario, children }) => {
  const { setTokens } = useAuthTokens();

  useLayoutEffect(() => {
    const previousTokens = getAuthTokens();
    setTokens(STORY_TOKENS);

    let failedOnce = false;

    const cleanupFetchMock = installStoryFetchMock(async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      const method = (init?.method ?? 'GET').toUpperCase();

      if (url.endsWith('/friends/presence-mode') && method === 'PATCH') {
        const body = JSON.parse(typeof init?.body === 'string' ? init.body : '{}') as { mode?: 'AUTO' | 'INVISIBLE' };
        const mode = body.mode ?? 'INVISIBLE';

        if (scenario === 'saving') {
          return new Promise<Response>(() => {});
        }
        if (scenario === 'error') {
          throw new TypeError('Failed to fetch');
        }
        if (scenario === 'error-once' && !failedOnce) {
          failedOnce = true;
          throw new TypeError('Failed to fetch');
        }

        await new Promise((resolve) => setTimeout(resolve, 150));
        return new Response(JSON.stringify({ success: true, data: { mode } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      return null;
    });

    return () => {
      cleanupFetchMock();
      if (previousTokens !== null) {
        setTokens(previousTokens);
      }
      window.localStorage.removeItem(STORAGE_KEY);
    };
  }, [scenario, setTokens]);

  return <>{children}</>;
};

const meta = {
  title: 'Features/Friends/PresenceVisibilityPanel',
  component: PresenceVisibilityPanel,
  args: {
    userId: STORY_USER_ID,
  },
  parameters: {
    presenceScenario: 'success' satisfies Scenario,
    presenceInitialMode: 'AUTO',
  },
  decorators: [
    (Story, context) => {
      const initialMode = (context.parameters.presenceInitialMode as 'AUTO' | 'INVISIBLE') ?? 'AUTO';
      if (initialMode === 'INVISIBLE') {
        window.localStorage.setItem(STORAGE_KEY, 'INVISIBLE');
      } else {
        window.localStorage.removeItem(STORAGE_KEY);
      }

      return (
        <PresenceMockProvider scenario={(context.parameters.presenceScenario as Scenario) ?? 'success'}>
          <div style={{ maxWidth: 760 }}>
            <Story />
          </div>
        </PresenceMockProvider>
      );
    },
  ],
} satisfies Meta<typeof PresenceVisibilityPanel>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const switchEl = canvas.getByRole('switch', { name: 'Отображаться офлайн' });

    await expect(switchEl).toHaveAttribute('aria-checked', 'false');
    await expect(canvas.getByText('Друзья видят ваш реальный статус, когда вы в сети.')).toBeVisible();

    await userEvent.click(switchEl);

    await waitFor(
      () => {
        expect(switchEl).toHaveAttribute('aria-checked', 'true');
        expect(window.localStorage.getItem(STORAGE_KEY)).toBe('INVISIBLE');
      },
      { timeout: 3000 },
    );
    await expect(canvas.getByText('Друзья видят вас офлайн, но соединение и игра продолжаются.')).toBeVisible();
  },
};

export const InvisibleMode: Story = {
  parameters: {
    presenceInitialMode: 'INVISIBLE',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const switchEl = canvas.getByRole('switch', { name: 'Отображаться офлайн' });

    await expect(switchEl).toHaveAttribute('aria-checked', 'true');
    await userEvent.click(switchEl);

    await waitFor(
      () => {
        expect(switchEl).toHaveAttribute('aria-checked', 'false');
        expect(window.localStorage.getItem(STORAGE_KEY)).toBe('AUTO');
      },
      { timeout: 3000 },
    );
  },
};

export const Saving: Story = {
  parameters: {
    presenceScenario: 'saving' satisfies Scenario,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const switchEl = canvas.getByRole('switch', { name: 'Отображаться офлайн' });

    switchEl.focus();
    await userEvent.keyboard(' ');

    await expect(await canvas.findByRole('status')).toHaveTextContent('Сохраняем настройку…');
    await expect(switchEl).toHaveAttribute('aria-busy', 'true');
    await expect(switchEl).toHaveAttribute('aria-disabled', 'true');
    await expect(switchEl).toHaveFocus();
  },
};

export const ErrorState: Story = {
  parameters: {
    presenceScenario: 'error' satisfies Scenario,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const switchEl = canvas.getByRole('switch', { name: 'Отображаться офлайн' });

    await userEvent.click(switchEl);

    await expect(await canvas.findByRole('alert')).toHaveTextContent('Не удалось подключиться к серверу');
    await expect(switchEl).toHaveAttribute('aria-checked', 'false');
    await expect(canvas.getByRole('button', { name: 'Повторить' })).toBeVisible();
  },
};

export const ErrorWithRetry: Story = {
  parameters: {
    presenceScenario: 'error-once' satisfies Scenario,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const switchEl = canvas.getByRole('switch', { name: 'Отображаться офлайн' });

    await userEvent.click(switchEl);

    await expect(await canvas.findByRole('alert')).toHaveTextContent('Не удалось подключиться к серверу');
    await expect(switchEl).toHaveAttribute('aria-checked', 'false');

    const retry = canvas.getByRole('button', { name: 'Повторить' });
    await userEvent.click(retry);
    await userEvent.click(retry);

    await waitFor(
      () => {
        expect(canvas.queryByRole('alert')).toBeNull();
        expect(switchEl).toHaveAttribute('aria-checked', 'true');
        expect(window.localStorage.getItem(STORAGE_KEY)).toBe('INVISIBLE');
      },
      { timeout: 3000 },
    );
  },
};

export const KeyboardToggle: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const switchEl = canvas.getByRole('switch', { name: 'Отображаться офлайн' });

    await userEvent.tab();
    await expect(switchEl).toHaveFocus();
    await expect(switchEl).toHaveAttribute('aria-checked', 'false');

    await userEvent.keyboard(' ');

    await waitFor(
      () => {
        expect(switchEl).toHaveAttribute('aria-checked', 'true');
        expect(window.localStorage.getItem(STORAGE_KEY)).toBe('INVISIBLE');
      },
      { timeout: 3000 },
    );
    await expect(switchEl).toHaveFocus();

    await userEvent.keyboard('{Enter}');

    await waitFor(
      () => {
        expect(switchEl).toHaveAttribute('aria-checked', 'false');
        expect(window.localStorage.getItem(STORAGE_KEY)).toBe('AUTO');
      },
      { timeout: 3000 },
    );
    await expect(switchEl).toHaveFocus();
  },
};

export const Light: Story = {
  globals: {
    theme: 'light',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('switch', { name: 'Отображаться офлайн' })).toBeVisible();
  },
};

export const Mobile: Story = {
  parameters: {
    viewport: { defaultViewport: 'mobile360' },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('switch', { name: 'Отображаться офлайн' })).toBeVisible();
    expect(canvasElement.ownerDocument.documentElement.scrollWidth).toBeLessThanOrEqual(
      canvasElement.ownerDocument.defaultView?.innerWidth ?? 360,
    );
  },
};
