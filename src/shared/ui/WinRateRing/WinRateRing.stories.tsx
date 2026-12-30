import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { WinRateRing } from '@/shared/ui';
import { expect, userEvent, within } from 'storybook/test';

const meta = {
  title: 'Shared/WinRateRing',
  component: WinRateRing,
  args: {
    percent: 57.8,
    label: 'Винрейт',
    legend: [
      { color: 'var(--accent-cyan-fg)', label: 'Победы — 74' },
      { color: 'var(--accent-coral-fg)', label: 'Поражения — 50' },
      { color: 'var(--text-muted)', label: 'Ничьи — 4' },
    ],
  },
} satisfies Meta<typeof WinRateRing>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    const legend = canvas.getByRole('list', { name: 'Винрейт' });
    await expect(within(legend).getAllByRole('listitem')).toHaveLength(3);
    await expect(within(legend).getByText('Победы — 74')).toBeVisible();

    const srTable = canvas.getByRole('table', { name: 'Винрейт', hidden: true });
    await expect(srTable.querySelectorAll('tbody tr')).toHaveLength(4);

    const toggle = canvas.getByRole('button', { name: 'Показать данные таблицей' });
    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const visibleTable = canvas.getByRole('table', { name: 'Винрейт' });
    await expect(visibleTable).toBeVisible();
    await expect(toggle.getAttribute('aria-controls')).toBe(visibleTable.id);
  },
};

export const CleanRowHeaderValues: Story = {
  args: {
    percent: 61.1,
    valueLabel: '61 %',
    label: 'винрейт',
    legend: [
      { color: 'var(--accent-cyan-fg)', label: 'Победы', valueText: '11' },
      { color: 'var(--accent-coral-fg)', label: 'Поражения', valueText: '7' },
    ],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    expect(canvasElement.querySelector('.ui-win-rate-ring__big')?.textContent).toBe('61 %');
    await expect(canvas.getByText('Победы — 11')).toBeVisible();
    await expect(canvas.getByText('Поражения — 7')).toBeVisible();

    const toggle = canvas.getByRole('button', { name: 'Показать данные таблицей' });
    await userEvent.click(toggle);

    const table = canvas.getByRole('table', { name: 'винрейт' });
    const headers = Array.from(table.querySelectorAll('tbody th[scope="row"]')).map((node) => node.textContent);
    expect(headers).toEqual(['винрейт', 'Победы', 'Поражения']);

    const rows = Array.from(table.querySelectorAll('tbody tr')).map(
      (row) => Array.from(row.querySelectorAll('td')).map((cell) => cell.textContent)[0],
    );
    expect(rows).toHaveLength(3);
    expect(rows[1]).toBe('11');
    expect(rows[2]).toBe('7');
  },
};

export const Empty: Story = {
  args: {
    percent: 0,
    label: 'Винрейт',
    valueLabel: '0%',
    legend: [
      { color: 'var(--accent-cyan-fg)', label: 'Победы — 0' },
      { color: 'var(--accent-coral-fg)', label: 'Поражения — 0' },
      { color: 'var(--text-muted)', label: 'Ничьи — 0' },
    ],
  },
};
