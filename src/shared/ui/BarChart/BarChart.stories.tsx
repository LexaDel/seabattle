import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { BarChart } from '@/shared/ui';
import { expect, userEvent, within } from 'storybook/test';

const meta = {
  title: 'Shared/BarChart',
  component: BarChart,
  args: {
    ariaLabel: 'Результаты по дням',
    items: [
      { label: '4', value: 3, title: 'Побед: 2, Поражений: 1' },
      { label: '5', value: 3, title: 'Побед: 3, Поражений: 0' },
      { label: '6', value: 3, tone: 'loss', title: 'Побед: 1, Поражений: 2' },
      { label: '7', value: 5, title: 'Побед: 4, Поражений: 1' },
      { label: '8', value: 4, title: 'Побед: 2, Поражений: 2' },
      { label: '9', value: 4, title: 'Побед: 3, Поражений: 1' },
      { label: '10', value: 5, title: 'Побед: 5, Поражений: 0' },
    ],
  },
} satisfies Meta<typeof BarChart>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    const toggle = canvas.getByRole('button', { name: 'Показать данные таблицей' });
    await userEvent.click(toggle);

    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const viewport = canvasElement.querySelector('.ui-bar-chart__table-viewport') as HTMLElement;
    await expect(within(viewport).getByText('Побед: 4, Поражений: 1')).toBeVisible();
  },
};

export const Empty: Story = {
  args: {
    ariaLabel: 'Нет данных',
    items: [],
  },
};
