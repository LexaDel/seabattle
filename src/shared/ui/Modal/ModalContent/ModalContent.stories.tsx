import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { expect } from 'storybook/test';

import { Alert } from '../../Alert';
import { Input } from '../../Input';
import { ModalContent } from './ModalContent';

const meta = {
  title: 'Shared/ModalContent',
  component: ModalContent,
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
    children: (
      <>
        <Input name="demo" label="Поле ввода" hint="Подсказка" />
        <Alert variant="error">Ошибка внутри содержимого модалки</Alert>
      </>
    ),
  },
} satisfies Meta<typeof ModalContent>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll('.ui-modal-content [role="alert"]')).toHaveLength(1);
  },
};

export const Light: Story = {
  globals: {
    theme: 'light',
  },
};
