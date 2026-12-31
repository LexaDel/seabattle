import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { PodiumCard } from '@/entities/leaderboard';
import { Avatar } from '@/shared/ui';

const meta = {
  title: 'Entities/Leaderboard/PodiumCard',
  component: PodiumCard,
} satisfies Meta<typeof PodiumCard>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    medal: '🥈',
    avatar: <Avatar size="lg">A</Avatar>,
    name: 'Морской_Волк',
    rating: '2 840',
    caption: '140 игр • 87 побед • 62% винрейт',
  },
};

export const First: Story = {
  args: {
    medal: '🥇',
    avatar: <Avatar size="lg">B</Avatar>,
    name: 'Адмирал_X',
    rating: '3 120',
    caption: '152 игры • 104 победы • 68% винрейт',
    first: true,
  },
};
