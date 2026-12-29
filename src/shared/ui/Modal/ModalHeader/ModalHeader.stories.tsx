import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { expect } from 'storybook/test';

import { ModalHeader } from './ModalHeader';

const meta = {
  title: 'Shared/ModalHeader',
  component: ModalHeader,
  decorators: [
    (Story) => (
      <div
        style={{
          background: 'var(--surface-panel)',
          border: '1px solid var(--line)',
          borderRadius: 'var(--radius-xl)',
          maxWidth: 440,
          padding: 24,
        }}
      >
        <Story />
      </div>
    ),
  ],
  args: {
    title: 'Приглашение в бой',
    description: 'Подтвердите действие, чтобы продолжить.',
  },
} satisfies Meta<typeof ModalHeader>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithRichDescription: Story = {
  args: {
    title: 'Удалить друга?',
    description: (
      <>
        Удалить <strong>Морской_Волк</strong> из друзей? Дружба будет удалена для обеих сторон.
      </>
    ),
  },
  play: async ({ canvasElement }) => {
    const strong = canvasElement.querySelector('strong');
    await expect(strong?.textContent).toBe('Морской_Волк');
  },
};

export const TitleOnly: Story = {
  args: {
    title: 'Информация об игроке',
    description: undefined,
  },
};

export const Light: Story = {
  globals: {
    theme: 'light',
  },
};
