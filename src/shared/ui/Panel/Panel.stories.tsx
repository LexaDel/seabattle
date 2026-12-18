import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { Panel } from '@/shared/ui';

const meta = {
  title: 'Shared/Panel',
  component: Panel,
  args: {
    children: 'Содержимое панели',
  },
} satisfies Meta<typeof Panel>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithTitleAndHint: Story = {
  args: {
    title: 'Настройки',
    hint: 'Дополнительная информация',
  },
};

export const LongText: Story = {
  args: {
    title: 'Очень длинный заголовок панели для проверки переноса и поведения на узком экране',
    hint: 'Длинная подсказка, которая объясняет содержимое панели и тоже должна корректно переноситься.',
    children:
      'Длинный текст содержимого панели. Здесь может быть описание, инструкция или произвольный контент, который должен оставаться читаемым.',
  },
  render: (args) => (
    <div style={{ width: 360 }}>
      <Panel {...args} />
    </div>
  ),
};
