import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { Pagination, PaginationItem } from '@/shared/ui';
import { useState } from 'react';

const meta = {
  title: 'Shared/Pagination',
  component: Pagination,
} satisfies Meta<typeof Pagination>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    children: null,
  },
  render: () => {
    const [page, setPage] = useState(1);
    const total = 5;

    return (
      <Pagination>
        <PaginationItem disabled={page === 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
          ←
        </PaginationItem>
        {Array.from({ length: total }, (_, i) => i + 1).map((p) => (
          <PaginationItem key={p} active={p === page} onClick={() => setPage(p)}>
            {p}
          </PaginationItem>
        ))}
        <PaginationItem disabled={page === total} onClick={() => setPage((p) => Math.min(total, p + 1))}>
          →
        </PaginationItem>
      </Pagination>
    );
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
};
