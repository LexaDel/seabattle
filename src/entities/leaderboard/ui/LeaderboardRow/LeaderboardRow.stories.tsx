import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { LeaderboardRow } from '@/entities/leaderboard';
import { Avatar } from '@/shared/ui';

const meta = {
  title: 'Entities/Leaderboard/LeaderboardRow',
  component: LeaderboardRow,
} satisfies Meta<typeof LeaderboardRow>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    rank: 4,
    player: <Avatar size="sm">M</Avatar>,
    name: 'Морпех',
    tag: 'Онлайн',
    matches: 140,
    wins: 74,
    winRate: '53%',
    rating: 2540,
    streak: 'L1',
  },
};

export const Me: Story = {
  args: {
    rank: 10,
    player: <Avatar size="sm">Я</Avatar>,
    name: 'Вы',
    tag: 'Это вы',
    matches: 108,
    wins: 51,
    winRate: '47%',
    rating: 2150,
    streak: '—',
    isMe: true,
  },
};
