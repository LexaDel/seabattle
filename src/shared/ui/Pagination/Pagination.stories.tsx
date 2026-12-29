import type { Meta, StoryObj } from '@storybook/react-webpack5';
import type { FC } from 'react';

import { Pagination, PaginationItem } from '@/shared/ui';
import { useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';

const meta = {
  title: 'Shared/Pagination',
  component: Pagination,
} satisfies Meta<typeof Pagination>;

export default meta;

type Story = StoryObj<typeof meta>;

interface PageButtonProps {
  page: number;
  currentPage: number;
  onSelect: (page: number) => void;
}

const PageButton: FC<PageButtonProps> = ({ page, currentPage, onSelect }) => {
  const handleClick = () => {
    onSelect(page);
  };

  return (
    <PaginationItem active={page === currentPage} onClick={handleClick}>
      {page}
    </PaginationItem>
  );
};

const DefaultDemo = () => {
  const [page, setPage] = useState(1);
  const total = 5;
  const handlePrev = () => {
    setPage((p) => Math.max(1, p - 1));
  };
  const handleNext = () => {
    setPage((p) => Math.min(total, p + 1));
  };
  const handleSelect = (nextPage: number) => {
    setPage(nextPage);
  };

  return (
    <Pagination>
      <PaginationItem disabled={page === 1} onClick={handlePrev}>
        ←
      </PaginationItem>
      {Array.from({ length: total }, (_, i) => i + 1).map((p) => (
        <PageButton key={p} page={p} currentPage={page} onSelect={handleSelect} />
      ))}
      <PaginationItem disabled={page === total} onClick={handleNext}>
        →
      </PaginationItem>
    </Pagination>
  );
};

export const Default: Story = {
  args: {
    children: null,
  },
  render: () => <DefaultDemo />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const page2 = canvas.getByRole('button', { name: '2' });
    const prev = canvas.getByRole('button', { name: '←' });

    await expect(prev).toBeDisabled();

    await userEvent.click(page2);
    await expect(page2).toHaveFocus();
    await expect(page2.className).toContain('ui-pagination__item--active');
    await expect(page2.getAttribute('aria-current')).toBe('page');
    await expect(prev).not.toBeDisabled();
  },
};

export const WithDisabledEdges: Story = {
  args: {
    children: null,
  },
  render: () => (
    <Pagination>
      <PaginationItem disabled>←</PaginationItem>
      <PaginationItem active>1</PaginationItem>
      <PaginationItem>2</PaginationItem>
      <PaginationItem>3</PaginationItem>
      <PaginationItem disabled>…</PaginationItem>
      <PaginationItem>13</PaginationItem>
      <PaginationItem>→</PaginationItem>
    </Pagination>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByRole('button', { name: '←' })).toBeDisabled();
    await expect(canvas.getByRole('button', { name: '…' })).toBeDisabled();
    await expect(canvas.getByRole('button', { name: '1' }).className).toContain('ui-pagination__item--active');
  },
};
