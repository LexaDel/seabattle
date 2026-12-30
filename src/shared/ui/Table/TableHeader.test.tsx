import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { TableHeaderColumn } from './TableHeader';

import { TableHeader } from './TableHeader';

const COLUMNS: TableHeaderColumn[] = [
  { key: 'rank', label: '#' },
  { key: 'name', label: 'Игрок' },
  { key: 'rating', label: 'Рейтинг', align: 'right' },
  { key: 'matches', label: 'Матчи', align: 'center', hideOnMobile: true },
];

describe('TableHeader', () => {
  it('renders semantic table header with scoped column headers by default', () => {
    render(
      <table>
        <TableHeader columns={COLUMNS} />
        <tbody>
          <tr>
            <td>row</td>
          </tr>
        </tbody>
      </table>,
    );

    const headers = screen.getAllByRole('columnheader');
    expect(headers).toHaveLength(4);
    expect(headers[0].tagName).toBe('TH');
    expect(headers[0].getAttribute('scope')).toBe('col');
    expect(headers[2].classList.contains('ui-table-header__cell--align-right')).toBe(true);
    expect(headers[3].classList.contains('ui-table-header__cell--align-center')).toBe(true);
    expect(headers[3].classList.contains('ui-table-header__cell--hide-mobile')).toBe(true);
  });

  it('renders decorative sticky grid header layout with shared cell classes and no columnheader roles', () => {
    const { container } = render(
      <TableHeader layout="grid" columns={COLUMNS} className="custom-grid-header" data-testid="grid-h" />,
    );

    const grid = screen.getByTestId('grid-h');
    expect(grid.tagName).toBe('DIV');
    expect(grid.getAttribute('aria-hidden')).toBe('true');
    expect(grid.classList.contains('ui-table-header--grid')).toBe(true);
    expect(grid.classList.contains('custom-grid-header')).toBe(true);
    expect(grid.children).toHaveLength(4);
    expect(screen.queryByRole('columnheader')).toBeNull();
    expect(container.querySelectorAll('.ui-table-header__cell')).toHaveLength(4);
  });
});
