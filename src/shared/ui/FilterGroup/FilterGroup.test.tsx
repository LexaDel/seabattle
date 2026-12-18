import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { FilterGroup, FilterGroupItem } from './index';

describe('FilterGroup', () => {
  it('renders horizontal group by default', () => {
    render(
      <FilterGroup aria-label="Фильтр">
        <FilterGroupItem active>Все</FilterGroupItem>
        <FilterGroupItem>Победы</FilterGroupItem>
      </FilterGroup>,
    );

    expect(screen.getByLabelText('Фильтр').className).toContain('ui-filter-group');
    expect(screen.getByRole('button', { name: 'Все' }).className).toContain('ui-filter-group__item--active');
  });

  it('renders vertical orientation', () => {
    render(
      <FilterGroup orientation="vertical" aria-label="Фильтр">
        <FilterGroupItem>Все</FilterGroupItem>
      </FilterGroup>,
    );

    expect(screen.getByLabelText('Фильтр').className).toContain('ui-filter-group--vertical');
  });
});
