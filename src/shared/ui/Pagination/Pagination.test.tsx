import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Pagination, PaginationItem } from './index';

describe('Pagination', () => {
  it('renders navigation with items', () => {
    render(
      <Pagination>
        <PaginationItem disabled>{'<'}</PaginationItem>
        <PaginationItem active>1</PaginationItem>
        <PaginationItem>2</PaginationItem>
        <PaginationItem>{'>'}</PaginationItem>
      </Pagination>,
    );

    expect(screen.getByRole('navigation', { name: 'Пагинация' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '1' }).className).toContain('ui-pagination__item--active');
    expect((screen.getByRole('button', { name: '<' }) as HTMLButtonElement).disabled).toBe(true);
  });
});
