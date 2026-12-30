import type { Meta, StoryObj } from '@storybook/react-webpack5';
import type { FC } from 'react';

import { useState } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import { Button } from '../Button';
import { Pagination, PaginationItem } from '../Pagination';
import { Table } from './Table';

const demoRows = Array.from({ length: 30 }, (_, index) => ({
  id: index + 1,
  name: `Игрок ${index + 1}`,
  rating: 2400 - index * 12,
}));

const InteractiveTableDemo: FC<{ withFooter?: boolean }> = ({ withFooter = true }) => {
  const [page, setPage] = useState(1);
  const start = (page - 1) * 10;
  const pageItems = demoRows.slice(start, start + 10);

  const handlePageOne = () => setPage(1);
  const handlePageTwo = () => setPage(2);
  const handleNext = () => setPage(page + 1);

  return (
    <Table
      label="Демонстрационная таблица"
      resetScrollKey={page}
      footer={
        withFooter ? (
          <Pagination aria-label="Страницы демо">
            <PaginationItem active={page === 1} aria-label="Страница 1" onClick={handlePageOne}>
              1
            </PaginationItem>
            <PaginationItem active={page === 2} aria-label="Страница 2" onClick={handlePageTwo}>
              2
            </PaginationItem>
            <Button size="small" onClick={handleNext}>
              Следующая
            </Button>
          </Pagination>
        ) : undefined
      }
    >
      <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 0 }}>
        <thead>
          <tr>
            <th style={{ background: 'var(--surface-panel)', padding: 12, textAlign: 'left' }}>Игрок</th>
            <th style={{ background: 'var(--surface-panel)', padding: 12, textAlign: 'right' }}>Рейтинг</th>
          </tr>
        </thead>
        <tbody>
          {pageItems.map((row) => (
            <tr key={row.id}>
              <td style={{ padding: 12, borderBottom: '1px solid var(--line)' }}>{row.name}</td>
              <td style={{ padding: 12, borderBottom: '1px solid var(--line)', textAlign: 'right' }}>{row.rating}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Table>
  );
};

const meta = {
  title: 'Shared/Table',
  component: Table,
  args: {
    label: 'Демонстрационная таблица',
    children: <div>Table content</div>,
  },
  render: (args) => (
    <div style={{ maxWidth: 720 }}>
      <Table {...args}>
        <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 0 }}>
          <thead>
            <tr>
              <th style={{ background: 'var(--surface-panel)', padding: 12, textAlign: 'left' }}>Показатель</th>
              <th style={{ background: 'var(--surface-panel)', padding: 12, textAlign: 'left' }}>Значение</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={{ padding: 12 }}>Матчи</td>
              <td style={{ padding: 12 }}>128</td>
            </tr>
            <tr>
              <td style={{ padding: 12 }}>Винрейт</td>
              <td style={{ padding: 12 }}>62%</td>
            </tr>
          </tbody>
        </table>
      </Table>
    </div>
  ),
} satisfies Meta<typeof Table>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('table')).toBeVisible();
    await expect(canvas.getByRole('region', { name: 'Демонстрационная таблица' })).toBeVisible();
  },
};

export const Light: Story = {
  globals: { theme: 'light' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('128')).toBeVisible();
  },
};

export const WithPinnedPaginationFooter: Story = {
  render: () => <InteractiveTableDemo />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const region = canvas.getByRole('region', { name: 'Демонстрационная таблица' }) as HTMLDivElement;

    await expect(canvas.getByText('Игрок 1')).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Страница 2' })).toBeVisible();

    region.scrollTop = 200;
    await userEvent.click(canvas.getByRole('button', { name: 'Страница 2' }));

    await expect(await canvas.findByText('Игрок 11')).toBeVisible();
    await expect(canvas.queryByText('Игрок 1')).toBeNull();
    await waitFor(() => expect(region.scrollTop).toBe(0));

    await userEvent.click(canvas.getByRole('button', { name: 'Страница 1' }));
    await expect(await canvas.findByText('Игрок 1')).toBeVisible();
  },
};

export const FewItemsWithoutFooter: Story = {
  render: () => <InteractiveTableDemo withFooter={false} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Игрок 10')).toBeVisible();
  },
};

export const Mobile320: Story = {
  globals: { viewport: 'mobile320', theme: 'light' },
  render: () => <InteractiveTableDemo />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText('Игрок 1')).toBeVisible();
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(320);
  },
};
