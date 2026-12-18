import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { PageHeader } from './PageHeader';

describe('PageHeader', () => {
  it('renders title and subtitle', () => {
    render(<PageHeader title="Профиль" subtitle="Статистика игрока" />);

    expect(screen.getByRole('heading', { name: 'Профиль' })).toBeTruthy();
    expect(screen.getByText('Статистика игрока')).toBeTruthy();
  });

  it('renders actions when provided', () => {
    render(<PageHeader title="Профиль" actions={<button type="button">Действие</button>} />);

    expect(screen.getByRole('button', { name: 'Действие' })).toBeTruthy();
  });
});
