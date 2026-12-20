import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { Modal } from '@/shared/ui';

const meta = {
  title: 'Shared/Modal',
  component: Modal,
  args: {
    ariaLabel: 'Пример модального окна',
    showCloseButton: true,
    closeOnEscape: true,
    closeOnBackdropClick: true,
    children: (
      <div style={{ padding: 24 }}>
        <h2 style={{ margin: '0 0 16px' }}>Заголовок окна</h2>
        <p style={{ margin: 0 }}>Содержимое модального диалога.</p>
      </div>
    ),
  },
  parameters: {
    layout: 'fullscreen',
  },
} satisfies Meta<typeof Modal>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithoutCloseButton: Story = {
  args: {
    showCloseButton: false,
    children: (
      <div style={{ padding: 24 }}>
        <h2 style={{ margin: '0 0 16px' }}>Информация</h2>
        <p style={{ margin: 0 }}>Это окно нельзя закрыть по крестику.</p>
      </div>
    ),
  },
};

export const NonClosable: Story = {
  args: {
    showCloseButton: false,
    closeOnEscape: false,
    closeOnBackdropClick: false,
    children: (
      <div style={{ padding: 24 }}>
        <h2 style={{ margin: '0 0 16px' }}>Игра окончена</h2>
        <p style={{ margin: 0 }}>Escape и клик по backdrop не закрывают окно.</p>
      </div>
    ),
  },
};

export const LongContent: Story = {
  args: {
    children: (
      <div style={{ padding: 24, maxWidth: 400 }}>
        <h2 style={{ margin: '0 0 16px' }}>Длинное содержимое</h2>
        <p style={{ margin: '0 0 12px' }}>
          Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore
          magna aliqua.
        </p>
        <p style={{ margin: '0 0 12px' }}>
          Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.
        </p>
        <p style={{ margin: 0 }}>
          Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.
        </p>
      </div>
    ),
  },
};

export const WithActions: Story = {
  args: {
    children: (
      <div style={{ padding: 24, minWidth: 320 }}>
        <h2 style={{ margin: '0 0 16px' }}>Подтвердите действие</h2>
        <p style={{ margin: '0 0 24px' }}>Вы уверены, что хотите продолжить?</p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
          <button type="button">Отмена</button>
          <button type="button">Подтвердить</button>
        </div>
      </div>
    ),
  },
};
