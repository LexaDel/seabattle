import type { ExtendedStats } from '@/features/profile';
import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { extendedStatsQueryKey } from '@/features/profile';
import { AUTH_USER_FIXTURE } from '@/test/fixtures';
import { expect, fn, userEvent, within } from 'storybook/test';

import { ProfileScreen } from './ProfileScreen';

const FRIENDS_OVERVIEW = {
  friends: [],
  incoming: [
    {
      id: 'request-1',
      sender: { userId: 'friend-1', displayName: 'Bob' },
      receiver: { userId: 'user-1', displayName: 'Alice' },
      status: 'PENDING',
      createdAt: '2026-12-29T10:00:00.000Z',
      updatedAt: '2026-12-29T10:00:00.000Z',
      respondedAt: null,
    },
  ],
  outgoing: [],
};

const EXTENDED_STATS: ExtendedStats = {
  matches: 18,
  wins: 11,
  losses: 7,
  winRate: 11 / 18,
  avgAccuracy: 0.6,
  currentStreak: { result: 'win', length: 3 },
  bestStreak: { result: 'win', length: 5 },
  matchesByDay: [
    { date: '2026-12-15', count: 4 },
    { date: '2026-12-16', count: 6 },
    { date: '2026-12-17', count: 8 },
  ],
  shipsSunk: { '1': 24, '2': 18, '3': 7, '4': 3 },
  previousPeriod: null,
};

const EMPTY_EXTENDED_STATS: ExtendedStats = {
  matches: 0,
  wins: 0,
  losses: 0,
  winRate: null,
  avgAccuracy: null,
  currentStreak: null,
  bestStreak: null,
  matchesByDay: [],
  shipsSunk: null,
  previousPeriod: null,
};

const meta = {
  title: 'Pages/ProfileScreen',
  component: ProfileScreen,
  args: {
    onBack: fn(),
    onOpenOnlineLobby: fn(),
  },
  parameters: {
    auth: {
      user: AUTH_USER_FIXTURE,
      status: 'authenticated',
    },
    queryClient: {
      queries: [
        {
          queryKey: extendedStatsQueryKey(),
          data: EXTENDED_STATS,
        },
        {
          queryKey: ['friends'],
          data: FRIENDS_OVERVIEW,
        },
      ],
    },
  },
} satisfies Meta<typeof ProfileScreen>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const cards = canvasElement.querySelectorAll('.extended-stats-kpi .stat-card__value');

    await expect(cards).toHaveLength(4);
    await expect(cards[0]).toHaveTextContent('18');
    await expect(cards[1]).toHaveTextContent('11');
    await expect(cards[2]).toHaveTextContent('5');
    await expect(canvasElement.querySelectorAll('.ui-bar-chart__bar')).toHaveLength(3);
    await expect(canvasElement.querySelector('.ui-win-rate-ring__big')).toHaveTextContent(/^61\s*%$/);
    await expect(canvasElement.querySelectorAll('[role="progressbar"]')).toHaveLength(4);
    expect(within(canvasElement).getByRole('region', { name: 'Расширенная статистика' })).toBeVisible();
  },
};

export const ZeroStats: Story = {
  parameters: {
    queryClient: {
      queries: [
        {
          queryKey: extendedStatsQueryKey(),
          data: EMPTY_EXTENDED_STATS,
        },
        {
          queryKey: ['friends'],
          data: { friends: [], incoming: [], outgoing: [] },
        },
      ],
    },
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);

    const cta = canvas.getByRole('button', { name: 'Играть онлайн' });
    await expect(cta).toBeVisible();
    await expect(canvas.getByText(/Пока нет матчей для расширенной статистики/)).toBeVisible();

    await userEvent.click(cta);
    await expect(args.onOpenOnlineLobby).toHaveBeenCalledTimes(1);
  },
};
